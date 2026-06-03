import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsUUID } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { ReportsService } from './application/use-cases/reports.service';

class ReportQueryDto {
  @ApiPropertyOptional({ example: '2024-01-01', description: 'Start date (YYYY-MM-DD)' })
  @IsDateString()
  dateFrom: string;

  @ApiPropertyOptional({ example: '2024-12-31', description: 'End date (YYYY-MM-DD)' })
  @IsDateString()
  dateTo: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  warehouseId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  materialId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  projectId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  costCenterId?: string;
}

@ApiTags('Reports')
@ApiBearerAuth()
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('consumption')
  @ApiOperation({
    summary: 'Consumption report by date range',
    description: 'Aggregates all EXIT movements in the period, grouped by material and project/cost center. Includes total costs.',
  })
  getConsumptionReport(@Query() query: ReportQueryDto) {
    return this.reportsService.getConsumptionReport(query);
  }

  @Get('stock-snapshot')
  @ApiOperation({
    summary: 'Current stock snapshot across all warehouses',
    description: 'Shows current stock levels, stock value, and low-stock flags for all materials.',
  })
  @ApiQuery({ name: 'warehouseId', required: false, type: String })
  getStockSnapshot(@Query('warehouseId') warehouseId?: string) {
    return this.reportsService.getCurrentStockSnapshot(warehouseId);
  }

  @Get('movement-history')
  @ApiOperation({
    summary: 'Full movement history report for a date range',
    description: 'Complete audit trail of all approved movements (ENTRY, EXIT, TRANSFER, ADJUSTMENT) in the period.',
  })
  getMovementHistory(@Query() query: ReportQueryDto) {
    return this.reportsService.getMovementHistory(query);
  }

  @Get('cost-centers')
  @ApiOperation({
    summary: 'Cost center consumption report',
    description: 'Shows material costs assigned to each cost center/project in the period.',
  })
  getCostCenterReport(@Query() query: ReportQueryDto) {
    return this.reportsService.getCostCenterReport(query);
  }
}
