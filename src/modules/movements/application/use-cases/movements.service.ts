import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from "@nestjs/common";
import { PrismaService } from "../../../../prisma/prisma.service";
import { MovementType, MovementStatus, Role } from "@prisma/client";
import { CreateMovementDto, FilterMovementDto } from "../dtos/movement.dto";
import {
  PaginationDto,
  paginate,
  getPaginationParams,
} from "../../../../common/pipes/pagination.dto";

@Injectable()
export class MovementsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateMovementDto, userId: string) {
    // Validate material exists
    const material = await this.prisma.material.findUnique({
      where: { id: dto.materialId },
    });
    if (!material) throw new NotFoundException("Material not found");

    // Validate warehouse exists
    const warehouse = await this.prisma.warehouse.findUnique({
      where: { id: dto.warehouseId },
    });
    if (!warehouse) throw new NotFoundException("Warehouse not found");

    // For TRANSFER, validate destination warehouse
    if (dto.type === MovementType.TRANSFER) {
      if (!dto.destinationWarehouseId) {
        throw new BadRequestException(
          "destinationWarehouseId is required for TRANSFER type"
        );
      }
      if (dto.destinationWarehouseId === dto.warehouseId) {
        throw new BadRequestException(
          "Source and destination warehouse cannot be the same"
        );
      }
      const destWarehouse = await this.prisma.warehouse.findUnique({
        where: { id: dto.destinationWarehouseId },
      });
      if (!destWarehouse)
        throw new NotFoundException("Destination warehouse not found");
    }

    // Get inventory record
    let inventory = await this.prisma.inventory.findUnique({
      where: {
        materialId_warehouseId: {
          materialId: dto.materialId,
          warehouseId: dto.warehouseId,
        },
      },
    });

    // Auto-create inventory record if it doesn't exist (for ENTRY)
    if (!inventory && dto.type === MovementType.ENTRY) {
      inventory = await this.prisma.inventory.create({
        data: {
          materialId: dto.materialId,
          warehouseId: dto.warehouseId,
          currentStock: 0,
          reservedStock: 0,
          availableStock: 0,
        },
      });
    }

    if (!inventory) {
      throw new NotFoundException(
        "No inventory record for this material/warehouse combination"
      );
    }

    // Validate sufficient stock for EXIT / TRANSFER
    if (
      ([MovementType.EXIT, MovementType.TRANSFER] as MovementType[]).includes(
        dto.type
      )
    ) {
      if (Number(inventory.availableStock) < dto.quantity) {
        throw new BadRequestException(
          `Insufficient stock. Available: ${inventory.availableStock} ${material.defaultUnit}, Requested: ${dto.quantity}`
        );
      }
    }

    const stockBefore = Number(inventory.currentStock);

    // Calculate unit cost from material if not set explicitly
    const unitCost = material.unitCost ? Number(material.unitCost) : null;
    const totalCost = unitCost ? unitCost * dto.quantity : null;

    // Create movement in a transaction
    const movement = await this.prisma.$transaction(async (tx) => {
      const newMovement = await tx.stockMovement.create({
        data: {
          materialId: dto.materialId,
          warehouseId: dto.warehouseId,
          destinationWarehouseId: dto.destinationWarehouseId,
          type: dto.type,
          status: MovementStatus.APPROVED, // auto-approve for simplicity; can be PENDING for workflow
          quantity: dto.quantity,
          unit: dto.unit,
          requestedById: userId,
          approvedById: userId,
          projectId: dto.projectId,
          costCenterId: dto.costCenterId,
          referenceDoc: dto.referenceDoc,
          notes: dto.notes,
          unitCost,
          totalCost,
          stockBefore,
          movementDate: dto.movementDate
            ? new Date(dto.movementDate)
            : new Date(),
          approvedAt: new Date(),
        },
        include: {
          material: {
            select: { id: true, name: true, code: true, defaultUnit: true },
          },
          warehouse: { select: { id: true, name: true, code: true } },
          requestedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
          project: { select: { id: true, name: true, code: true } },
          costCenter: { select: { id: true, name: true, code: true } },
        },
      });

      // Update stock levels
      let stockDelta = 0;
      if (([MovementType.ENTRY] as MovementType[]).includes(dto.type))
        stockDelta = dto.quantity;
      if (
        ([MovementType.EXIT, MovementType.TRANSFER] as MovementType[]).includes(
          dto.type
        )
      )
        stockDelta = -dto.quantity;
      if (dto.type === MovementType.ADJUSTMENT) stockDelta = dto.quantity; // positive or negative

      const newStock = stockBefore + stockDelta;
      await tx.inventory.update({
        where: { id: inventory.id },
        data: {
          currentStock: newStock,
          availableStock: Math.max(
            0,
            newStock - Number(inventory.reservedStock)
          ),
          lastMovementAt: new Date(),
        },
      });

      await tx.stockMovement.update({
        where: { id: newMovement.id },
        data: { stockAfter: newStock },
      });

      // For TRANSFER, create ENTRY in destination warehouse
      if (dto.type === MovementType.TRANSFER && dto.destinationWarehouseId) {
        let destInventory = await tx.inventory.findUnique({
          where: {
            materialId_warehouseId: {
              materialId: dto.materialId,
              warehouseId: dto.destinationWarehouseId,
            },
          },
        });

        if (!destInventory) {
          destInventory = await tx.inventory.create({
            data: {
              materialId: dto.materialId,
              warehouseId: dto.destinationWarehouseId,
              currentStock: 0,
              reservedStock: 0,
              availableStock: 0,
            },
          });
        }

        const destStockBefore = Number(destInventory.currentStock);
        const destStockAfter = destStockBefore + dto.quantity;

        await tx.inventory.update({
          where: { id: destInventory.id },
          data: {
            currentStock: destStockAfter,
            availableStock: Math.max(
              0,
              destStockAfter - Number(destInventory.reservedStock)
            ),
            lastMovementAt: new Date(),
          },
        });
      }

      return newMovement;
    });

    return movement;
  }

  async findAll(filters: FilterMovementDto, pagination: PaginationDto) {
    const { skip, take } = getPaginationParams(
      pagination.page ?? 1,
      pagination.limit ?? 20
    );

    const where: any = {};
    if (filters.materialId) where.materialId = filters.materialId;
    if (filters.warehouseId) where.warehouseId = filters.warehouseId;
    if (filters.projectId) where.projectId = filters.projectId;
    if (filters.costCenterId) where.costCenterId = filters.costCenterId;
    if (filters.type) where.type = filters.type;
    if (filters.requestedById) where.requestedById = filters.requestedById;
    if (filters.dateFrom || filters.dateTo) {
      where.movementDate = {};
      if (filters.dateFrom) where.movementDate.gte = new Date(filters.dateFrom);
      if (filters.dateTo) where.movementDate.lte = new Date(filters.dateTo);
    }

    const [data, total] = await Promise.all([
      this.prisma.stockMovement.findMany({
        where,
        skip,
        take,
        include: {
          material: {
            select: {
              id: true,
              name: true,
              code: true,
              defaultUnit: true,
              measurementType: true,
            },
          },
          warehouse: { select: { id: true, name: true, code: true } },
          requestedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
          approvedBy: { select: { id: true, firstName: true, lastName: true } },
          project: { select: { id: true, name: true, code: true } },
          costCenter: { select: { id: true, name: true, code: true } },
        },
        orderBy: { movementDate: "desc" },
      }),
      this.prisma.stockMovement.count({ where }),
    ]);

    return paginate(data, total, pagination.page ?? 1, pagination.limit ?? 20);
  }

  async findOne(id: string) {
    const movement = await this.prisma.stockMovement.findUnique({
      where: { id },
      include: {
        material: true,
        warehouse: true,
        requestedBy: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            role: true,
          },
        },
        approvedBy: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            role: true,
          },
        },
        project: true,
        costCenter: true,
      },
    });
    if (!movement) throw new NotFoundException(`Movement ${id} not found`);
    return movement;
  }

  async getMovementsByMaterial(materialId: string, pagination: PaginationDto) {
    return this.findAll({ materialId }, pagination);
  }

  async getMovementsByProject(projectId: string, pagination: PaginationDto) {
    return this.findAll({ projectId }, pagination);
  }
}
