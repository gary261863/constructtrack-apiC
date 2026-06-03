import { Controller, Get, Post, Patch, Delete, Param, Query, Body } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { AlertType, AlertStatus, Role } from '@prisma/client';
import { IsEnum, IsNumber, IsOptional, IsUUID, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AlertsService } from './application/use-cases/alerts.service';
import { CurrentUser, Roles } from '../../common/decorators';
import { PaginationDto } from '../../common/pipes/pagination.dto';

class CreateAlertRuleDto {
  @ApiPropertyOptional({ description: 'Material ID (null = applies to all)' })
  @IsOptional()
  @IsUUID()
  materialId?: string;

  @ApiProperty({ enum: AlertType })
  @IsEnum(AlertType)
  alertType: AlertType;

  @ApiProperty({ example: 100 })
  @IsNumber()
  @Min(0)
  threshold: number;
}

@ApiTags('Alerts')
@ApiBearerAuth()
@Controller('alerts')
export class AlertsController {
  constructor(private readonly alertsService: AlertsService) {}

  @Get()
  @ApiOperation({ summary: 'List all alerts with optional status/type filter' })
  @ApiQuery({ name: 'status', enum: AlertStatus, required: false })
  @ApiQuery({ name: 'alertType', enum: AlertType, required: false })
  findAll(
    @Query('status') status?: AlertStatus,
    @Query('alertType') alertType?: AlertType,
    @Query() pagination?: PaginationDto,
  ) {
    return this.alertsService.findAll({ status, alertType }, pagination);
  }

  @Get('summary')
  @ApiOperation({ summary: 'Get active alerts count summary (dashboard widget)' })
  getSummary() {
    return this.alertsService.getActiveCount();
  }

  @Post('check')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN, Role.WAREHOUSE_MANAGER)
  @ApiOperation({ summary: 'Manually trigger an inventory alert check' })
  triggerCheck() {
    return this.alertsService.triggerManualCheck();
  }

  @Patch(':id/acknowledge')
  @ApiOperation({ summary: 'Acknowledge an alert (mark as seen)' })
  acknowledge(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.alertsService.acknowledge(id, userId);
  }

  // ── Alert Rules ────────────────────────────────────────────

  @Get('rules')
  @ApiOperation({ summary: 'List all alert rules' })
  findAllRules() {
    return this.alertsService.findAllRules();
  }

  @Post('rules')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN, Role.WAREHOUSE_MANAGER)
  @ApiOperation({ summary: 'Create an alert rule for a material or globally' })
  createRule(@Body() dto: CreateAlertRuleDto) {
    return this.alertsService.createAlertRule(dto);
  }

  @Delete('rules/:id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Delete an alert rule' })
  deleteRule(@Param('id') id: string) {
    return this.alertsService.deleteRule(id);
  }
}
