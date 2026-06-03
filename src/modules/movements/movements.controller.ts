import { Controller, Get, Post, Body, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam } from '@nestjs/swagger';
import { MovementsService } from './application/use-cases/movements.service';
import { CreateMovementDto, FilterMovementDto } from './application/dtos/movement.dto';
import { CurrentUser } from '../../common/decorators';
import { PaginationDto } from '../../common/pipes/pagination.dto';

@ApiTags('Movements')
@ApiBearerAuth()
@Controller('movements')
export class MovementsController {
  constructor(private readonly movementsService: MovementsService) {}

  @Post()
  @ApiOperation({
    summary: 'Register a stock movement (ENTRY, EXIT, TRANSFER, ADJUSTMENT, RETURN)',
    description: `
**Traceability**: Every movement records WHO, WHAT, WHEN, WHERE and for WHICH PROJECT/COST CENTER.

- **ENTRY**: Increases stock (purchases, transfers received)
- **EXIT**: Decreases stock (consumption, assigned to cost center)
- **TRANSFER**: Moves stock between warehouses (auto-creates ENTRY in destination)
- **ADJUSTMENT**: Manual correction (positive or negative quantity)
- **RETURN**: Returns previously consumed material
    `,
  })
  create(@Body() dto: CreateMovementDto, @CurrentUser('id') userId: string) {
    return this.movementsService.create(dto, userId);
  }

  @Get()
  @ApiOperation({ summary: 'List movements with full traceability filters' })
  findAll(@Query() filters: FilterMovementDto, @Query() pagination: PaginationDto) {
    return this.movementsService.findAll(filters, pagination);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get movement detail with full traceability chain' })
  @ApiParam({ name: 'id', type: String })
  findOne(@Param('id') id: string) {
    return this.movementsService.findOne(id);
  }

  @Get('by-material/:materialId')
  @ApiOperation({ summary: 'Get all movements for a specific material' })
  getByMaterial(@Param('materialId') materialId: string, @Query() pagination: PaginationDto) {
    return this.movementsService.getMovementsByMaterial(materialId, pagination);
  }

  @Get('by-project/:projectId')
  @ApiOperation({ summary: 'Get all movements assigned to a project (cost traceability)' })
  getByProject(@Param('projectId') projectId: string, @Query() pagination: PaginationDto) {
    return this.movementsService.getMovementsByProject(projectId, pagination);
  }
}
