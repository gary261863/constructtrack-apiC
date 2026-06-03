import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../../prisma/prisma.service';
import { AlertType, AlertStatus } from '@prisma/client';
import { PaginationDto, paginate, getPaginationParams } from '../../../../common/pipes/pagination.dto';

@Injectable()
export class AlertsService {
  private readonly logger = new Logger(AlertsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  // ── Scheduled Alert Check ─────────────────────────────────

  @Cron(CronExpression.EVERY_30_MINUTES)
  async checkInventoryAlerts() {
    this.logger.log('🔍 Running scheduled inventory alert check...');

    const inventories = await this.prisma.inventory.findMany({
      include: {
        material: { include: { alertRules: true } },
        warehouse: { select: { id: true, name: true, code: true } },
      },
    });

    let alertsCreated = 0;

    for (const inventory of inventories) {
      const currentStock = Number(inventory.currentStock);
      const rules = inventory.material.alertRules;

      for (const rule of rules) {
        if (!rule.isActive) continue;

        const threshold = Number(rule.threshold);
        const shouldAlert =
          (rule.alertType === AlertType.LOW_STOCK && currentStock <= threshold && currentStock > 0) ||
          (rule.alertType === AlertType.OUT_OF_STOCK && currentStock <= 0) ||
          (rule.alertType === AlertType.OVERSTOCK &&
            inventory.maximumStock &&
            currentStock >= Number(inventory.maximumStock));

        if (shouldAlert) {
          // Check if active alert already exists for this inventory+type
          const existingAlert = await this.prisma.alert.findFirst({
            where: {
              inventoryId: inventory.id,
              alertType: rule.alertType,
              status: AlertStatus.ACTIVE,
            },
          });

          if (!existingAlert) {
            await this.prisma.alert.create({
              data: {
                inventoryId: inventory.id,
                alertType: rule.alertType,
                message: this.buildAlertMessage(
                  rule.alertType,
                  inventory.material.name,
                  inventory.warehouse.name,
                  currentStock,
                  threshold,
                  inventory.material.defaultUnit,
                ),
                currentStock,
                thresholdValue: threshold,
              },
            });
            alertsCreated++;
            this.logger.warn(
              `⚠️  Alert created: ${rule.alertType} for ${inventory.material.name} in ${inventory.warehouse.name}`,
            );
          }
        } else {
          // Auto-resolve alerts that are no longer triggered
          await this.prisma.alert.updateMany({
            where: {
              inventoryId: inventory.id,
              alertType: rule.alertType,
              status: AlertStatus.ACTIVE,
            },
            data: { status: AlertStatus.RESOLVED, resolvedAt: new Date() },
          });
        }
      }
    }

    this.logger.log(`✅ Alert check complete. ${alertsCreated} new alerts created.`);
    return { checked: inventories.length, alertsCreated };
  }

  private buildAlertMessage(
    alertType: AlertType,
    materialName: string,
    warehouseName: string,
    currentStock: number,
    threshold: number,
    unit: string,
  ): string {
    switch (alertType) {
      case AlertType.OUT_OF_STOCK:
        return `🚨 OUT OF STOCK: "${materialName}" has NO stock in warehouse "${warehouseName}"`;
      case AlertType.LOW_STOCK:
        return `⚠️ LOW STOCK: "${materialName}" in "${warehouseName}" is at ${currentStock} ${unit} (threshold: ${threshold} ${unit})`;
      case AlertType.OVERSTOCK:
        return `📦 OVERSTOCK: "${materialName}" in "${warehouseName}" exceeds maximum (current: ${currentStock} ${unit})`;
      default:
        return `Alert for ${materialName} in ${warehouseName}`;
    }
  }

  // ── CRUD ──────────────────────────────────────────────────

  async findAll(filters: { status?: AlertStatus; alertType?: AlertType }, pagination: PaginationDto = {}) {
    const { skip, take } = getPaginationParams(pagination.page ?? 1, pagination.limit ?? 20);
    const where: any = {};
    if (filters.status) where.status = filters.status;
    if (filters.alertType) where.alertType = filters.alertType;

    const [data, total] = await Promise.all([
      this.prisma.alert.findMany({
        where,
        skip,
        take,
        include: {
          inventory: {
            include: {
              material: { select: { id: true, name: true, code: true, defaultUnit: true } },
              warehouse: { select: { id: true, name: true, code: true } },
            },
          },
          acknowledgedBy: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      }),
      this.prisma.alert.count({ where }),
    ]);

    return paginate(data, total, pagination.page ?? 1, pagination.limit ?? 20);
  }

  async acknowledge(id: string, userId: string) {
    const alert = await this.prisma.alert.findUnique({ where: { id } });
    if (!alert) throw new NotFoundException(`Alert ${id} not found`);

    return this.prisma.alert.update({
      where: { id },
      data: {
        status: AlertStatus.ACKNOWLEDGED,
        acknowledgedById: userId,
        acknowledgedAt: new Date(),
      },
    });
  }

  async getActiveCount() {
    const [active, outOfStock, lowStock] = await Promise.all([
      this.prisma.alert.count({ where: { status: AlertStatus.ACTIVE } }),
      this.prisma.alert.count({ where: { status: AlertStatus.ACTIVE, alertType: AlertType.OUT_OF_STOCK } }),
      this.prisma.alert.count({ where: { status: AlertStatus.ACTIVE, alertType: AlertType.LOW_STOCK } }),
    ]);
    return { total: active, outOfStock, lowStock };
  }

  async triggerManualCheck() {
    return this.checkInventoryAlerts();
  }

  async createAlertRule(data: { materialId?: string; alertType: AlertType; threshold: number }) {
    return this.prisma.alertRule.create({ data });
  }

  async findAllRules() {
    return this.prisma.alertRule.findMany({
      include: { material: { select: { id: true, name: true, code: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async deleteRule(id: string) {
    const rule = await this.prisma.alertRule.findUnique({ where: { id } });
    if (!rule) throw new NotFoundException(`Alert rule ${id} not found`);
    return this.prisma.alertRule.delete({ where: { id } });
  }
}
