import { Controller, Get, Patch, Param, Query, Body } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { InventoryService, UpdateInventoryThresholdsDto } from './application/use-cases/inventory.service';
import { Roles } from '../../common/decorators';
import { PaginationDto } from '../../common/pipes/pagination.dto';

@ApiTags('Inventory')
@ApiBearerAuth()
@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get()
  @ApiOperation({ summary: 'List all inventory records across warehouses' })
  @ApiQuery({ name: 'warehouseId', required: false })
  @ApiQuery({ name: 'materialId', required: false })
  @ApiQuery({ name: 'lowStock', required: false, type: Boolean })
  findAll(
    @Query('warehouseId') warehouseId?: string,
    @Query('materialId') materialId?: string,
    @Query('lowStock') lowStock?: boolean,
    @Query() pagination?: PaginationDto,
  ) {
    return this.inventoryService.findAll({ warehouseId, materialId, lowStock }, pagination);
  }

  @Get('low-stock')
  @ApiOperation({ summary: 'Get all items below minimum stock threshold' })
  getLowStockItems() {
    return this.inventoryService.getLowStockItems();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get inventory record detail with active alerts' })
  findOne(@Param('id') id: string) {
    return this.inventoryService.findOne(id);
  }

  @Patch(':id/thresholds')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN, Role.WAREHOUSE_MANAGER)
  @ApiOperation({ summary: 'Update minimum/maximum stock thresholds for alert triggering' })
  updateThresholds(@Param('id') id: string, @Body() dto: UpdateInventoryThresholdsDto) {
    return this.inventoryService.updateThresholds(id, dto);
  }
}
