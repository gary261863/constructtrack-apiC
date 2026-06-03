import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { IsNumber, IsOptional, IsUUID, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PrismaService } from '../../../../prisma/prisma.service';
import { PaginationDto, paginate, getPaginationParams } from '../../../../common/pipes/pagination.dto';

export class UpdateInventoryThresholdsDto {
  @ApiPropertyOptional({ example: 500 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  minimumStock?: number;

  @ApiPropertyOptional({ example: 10000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  maximumStock?: number;

  @ApiPropertyOptional({ example: 1000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  reorderPoint?: number;
}

export class CreateInventoryDto {
  @IsUUID()
  materialId: string;

  @IsUUID()
  warehouseId: string;
}

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(filters: { warehouseId?: string; materialId?: string; lowStock?: boolean }, pagination: PaginationDto = {}) {
    const { skip, take } = getPaginationParams(pagination.page ?? 1, pagination.limit ?? 20);

    const where: any = {};
    if (filters.warehouseId) where.warehouseId = filters.warehouseId;
    if (filters.materialId) where.materialId = filters.materialId;

    const [data, total] = await Promise.all([
      this.prisma.inventory.findMany({
        where,
        skip,
        take,
        include: {
          material: {
            include: { category: { select: { id: true, name: true, color: true } } },
          },
          warehouse: { select: { id: true, name: true, code: true } },
        },
        orderBy: [{ warehouse: { name: 'asc' } }, { material: { name: 'asc' } }],
      }),
      this.prisma.inventory.count({ where }),
    ]);

    // Filter low stock in-memory if needed
    const filtered = filters.lowStock
      ? data.filter(
          (inv) => inv.minimumStock && Number(inv.currentStock) <= Number(inv.minimumStock),
        )
      : data;

    return paginate(
      filtered.map((inv) => ({
        ...inv,
        currentStock: Number(inv.currentStock),
        reservedStock: Number(inv.reservedStock),
        availableStock: Number(inv.availableStock),
        minimumStock: inv.minimumStock ? Number(inv.minimumStock) : null,
        maximumStock: inv.maximumStock ? Number(inv.maximumStock) : null,
        reorderPoint: inv.reorderPoint ? Number(inv.reorderPoint) : null,
        isLowStock: inv.minimumStock && Number(inv.currentStock) <= Number(inv.minimumStock),
        isOutOfStock: Number(inv.currentStock) <= 0,
        stockValue:
          Math.round(Number(inv.material.unitCost || 0) * Number(inv.currentStock) * 100) / 100,
      })),
      filters.lowStock ? filtered.length : total,
      pagination.page ?? 1,
      pagination.limit ?? 20,
    );
  }

  async findOne(id: string) {
    const inventory = await this.prisma.inventory.findUnique({
      where: { id },
      include: {
        material: { include: { category: true, alertRules: true } },
        warehouse: true,
        alerts: { where: { status: 'ACTIVE' }, orderBy: { createdAt: 'desc' } },
      },
    });
    if (!inventory) throw new NotFoundException(`Inventory record ${id} not found`);
    return inventory;
  }

  async findByMaterialAndWarehouse(materialId: string, warehouseId: string) {
    const inventory = await this.prisma.inventory.findUnique({
      where: { materialId_warehouseId: { materialId, warehouseId } },
      include: {
        material: { include: { category: true } },
        warehouse: true,
        alerts: { where: { status: 'ACTIVE' } },
      },
    });
    if (!inventory) throw new NotFoundException('No inventory record for this material/warehouse combination');
    return inventory;
  }

  async updateThresholds(id: string, dto: UpdateInventoryThresholdsDto) {
    const inventory = await this.prisma.inventory.findUnique({ where: { id } });
    if (!inventory) throw new NotFoundException(`Inventory record ${id} not found`);

    if (dto.minimumStock !== undefined && dto.maximumStock !== undefined) {
      if (dto.minimumStock >= dto.maximumStock) {
        throw new BadRequestException('minimumStock must be less than maximumStock');
      }
    }

    return this.prisma.inventory.update({
      where: { id },
      data: dto,
    });
  }

  async getLowStockItems() {
    const inventories = await this.prisma.inventory.findMany({
      where: {
        minimumStock: { not: null },
      },
      include: {
        material: { select: { id: true, name: true, code: true, defaultUnit: true } },
        warehouse: { select: { id: true, name: true, code: true } },
      },
    });

    return inventories
      .filter((inv) => Number(inv.currentStock) <= Number(inv.minimumStock))
      .map((inv) => ({
        ...inv,
        currentStock: Number(inv.currentStock),
        minimumStock: Number(inv.minimumStock),
        deficit: Number(inv.minimumStock) - Number(inv.currentStock),
        isOutOfStock: Number(inv.currentStock) <= 0,
      }));
  }
}
