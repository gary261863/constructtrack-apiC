import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../../../prisma/prisma.service';
import { MovementType } from '@prisma/client';

export interface ReportFilters {
  dateFrom: string;
  dateTo: string;
  warehouseId?: string;
  materialId?: string;
  projectId?: string;
  costCenterId?: string;
}

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  private validateDates(dateFrom: string, dateTo: string) {
    const from = new Date(dateFrom);
    const to = new Date(dateTo);
    if (isNaN(from.getTime()) || isNaN(to.getTime())) {
      throw new BadRequestException('Invalid date format. Use YYYY-MM-DD');
    }
    if (from > to) throw new BadRequestException('dateFrom must be before dateTo');
    return { from, to: new Date(to.setHours(23, 59, 59, 999)) };
  }

  // ── Consumption Report by Date Range ──────────────────────
  async getConsumptionReport(filters: ReportFilters) {
    const { from, to } = this.validateDates(filters.dateFrom, filters.dateTo);

    const where: any = {
      type: MovementType.EXIT,
      status: 'APPROVED',
      movementDate: { gte: from, lte: to },
    };
    if (filters.warehouseId) where.warehouseId = filters.warehouseId;
    if (filters.materialId) where.materialId = filters.materialId;
    if (filters.projectId) where.projectId = filters.projectId;
    if (filters.costCenterId) where.costCenterId = filters.costCenterId;

    const movements = await this.prisma.stockMovement.findMany({
      where,
      include: {
        material: { select: { id: true, name: true, code: true, defaultUnit: true, measurementType: true } },
        warehouse: { select: { id: true, name: true, code: true } },
        requestedBy: { select: { id: true, firstName: true, lastName: true } },
        project: { select: { id: true, name: true, code: true } },
        costCenter: { select: { id: true, name: true, code: true } },
      },
      orderBy: { movementDate: 'desc' },
    });

    // Aggregate by material
    const byMaterial = new Map<string, any>();
    for (const m of movements) {
      const key = m.material.id;
      if (!byMaterial.has(key)) {
        byMaterial.set(key, {
          material: m.material,
          totalQuantity: 0,
          totalCost: 0,
          movementCount: 0,
          movements: [],
        });
      }
      const entry = byMaterial.get(key);
      entry.totalQuantity += Number(m.quantity);
      entry.totalCost += Number(m.totalCost || 0);
      entry.movementCount++;
      entry.movements.push(m);
    }

    // Aggregate by project/cost center
    const byProject = new Map<string, any>();
    for (const m of movements) {
      if (!m.projectId) continue;
      const key = m.projectId;
      if (!byProject.has(key)) {
        byProject.set(key, {
          project: m.project,
          totalCost: 0,
          movementCount: 0,
          materials: new Map<string, any>(),
        });
      }
      const entry = byProject.get(key);
      entry.totalCost += Number(m.totalCost || 0);
      entry.movementCount++;

      // Also aggregate by material within project
      const matKey = m.material.id;
      if (!entry.materials.has(matKey)) {
        entry.materials.set(matKey, { material: m.material, totalQuantity: 0, totalCost: 0 });
      }
      entry.materials.get(matKey).totalQuantity += Number(m.quantity);
      entry.materials.get(matKey).totalCost += Number(m.totalCost || 0);
    }

    const totalCost = movements.reduce((sum, m) => sum + Number(m.totalCost || 0), 0);

    return {
      period: { from: from.toISOString(), to: to.toISOString() },
      summary: {
        totalMovements: movements.length,
        totalCost: Math.round(totalCost * 100) / 100,
        uniqueMaterials: byMaterial.size,
        uniqueProjects: byProject.size,
      },
      byMaterial: Array.from(byMaterial.values()).map((e) => ({
        ...e,
        totalQuantity: Math.round(e.totalQuantity * 1000) / 1000,
        totalCost: Math.round(e.totalCost * 100) / 100,
        movements: undefined, // remove details from summary
      })),
      byProject: Array.from(byProject.values()).map((e) => ({
        project: e.project,
        totalCost: Math.round(e.totalCost * 100) / 100,
        movementCount: e.movementCount,
        materials: Array.from(e.materials.values()),
      })),
    };
  }

  // ── Stock Snapshot ────────────────────────────────────────
  async getCurrentStockSnapshot(warehouseId?: string) {
    const where: any = {};
    if (warehouseId) where.warehouseId = warehouseId;

    const inventories = await this.prisma.inventory.findMany({
      where,
      include: {
        material: {
          include: { category: { select: { id: true, name: true, color: true } } },
        },
        warehouse: { select: { id: true, name: true, code: true } },
      },
      orderBy: [{ warehouse: { name: 'asc' } }, { material: { name: 'asc' } }],
    });

    const stockValue = inventories.reduce((sum, inv) => {
      const cost = Number(inv.material.unitCost || 0);
      return sum + cost * Number(inv.currentStock);
    }, 0);

    return {
      generatedAt: new Date().toISOString(),
      totalStockValue: Math.round(stockValue * 100) / 100,
      totalRecords: inventories.length,
      inventory: inventories.map((inv) => ({
        ...inv,
        currentStock: Number(inv.currentStock),
        reservedStock: Number(inv.reservedStock),
        availableStock: Number(inv.availableStock),
        minimumStock: inv.minimumStock ? Number(inv.minimumStock) : null,
        maximumStock: inv.maximumStock ? Number(inv.maximumStock) : null,
        reorderPoint: inv.reorderPoint ? Number(inv.reorderPoint) : null,
        stockValue: Math.round(Number(inv.material.unitCost || 0) * Number(inv.currentStock) * 100) / 100,
        isLowStock: inv.minimumStock && Number(inv.currentStock) <= Number(inv.minimumStock),
        isOutOfStock: Number(inv.currentStock) <= 0,
      })),
    };
  }

  // ── Movement History ──────────────────────────────────────
  async getMovementHistory(filters: ReportFilters) {
    const { from, to } = this.validateDates(filters.dateFrom, filters.dateTo);

    const where: any = {
      movementDate: { gte: from, lte: to },
      status: 'APPROVED',
    };
    if (filters.warehouseId) where.warehouseId = filters.warehouseId;
    if (filters.materialId) where.materialId = filters.materialId;
    if (filters.projectId) where.projectId = filters.projectId;

    const movements = await this.prisma.stockMovement.findMany({
      where,
      include: {
        material: { select: { id: true, name: true, code: true, defaultUnit: true } },
        warehouse: { select: { id: true, name: true, code: true } },
        requestedBy: { select: { id: true, firstName: true, lastName: true } },
        approvedBy: { select: { id: true, firstName: true, lastName: true } },
        project: { select: { id: true, name: true, code: true } },
        costCenter: { select: { id: true, name: true, code: true } },
      },
      orderBy: { movementDate: 'desc' },
    });

    // Group by type
    const summary = movements.reduce(
      (acc, m) => {
        acc[m.type] = (acc[m.type] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>,
    );

    return {
      period: { from: from.toISOString(), to: to.toISOString() },
      summary,
      totalMovements: movements.length,
      movements,
    };
  }

  // ── Cost Center Costs ─────────────────────────────────────
  async getCostCenterReport(filters: ReportFilters) {
    const { from, to } = this.validateDates(filters.dateFrom, filters.dateTo);

    const costCenters = await this.prisma.costCenter.findMany({
      where: filters.projectId ? { projectId: filters.projectId } : undefined,
      include: {
        project: { select: { id: true, name: true, code: true } },
        movements: {
          where: {
            movementDate: { gte: from, lte: to },
            status: 'APPROVED',
            type: MovementType.EXIT,
          },
          include: {
            material: { select: { id: true, name: true, code: true, defaultUnit: true } },
          },
        },
      },
    });

    return {
      period: { from: from.toISOString(), to: to.toISOString() },
      costCenters: costCenters.map((cc) => {
        const totalCost = cc.movements.reduce((sum, m) => sum + Number(m.totalCost || 0), 0);
        return {
          id: cc.id,
          name: cc.name,
          code: cc.code,
          project: cc.project,
          totalMovements: cc.movements.length,
          totalCost: Math.round(totalCost * 100) / 100,
          materials: cc.movements.reduce(
            (acc, m) => {
              const key = m.material.code;
              if (!acc[key]) acc[key] = { material: m.material, quantity: 0, cost: 0 };
              acc[key].quantity += Number(m.quantity);
              acc[key].cost += Number(m.totalCost || 0);
              return acc;
            },
            {} as Record<string, any>,
          ),
        };
      }),
    };
  }
}
