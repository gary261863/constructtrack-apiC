import { Controller, Get, Post, Put, Patch, Delete, Body, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { MaterialsService } from './application/use-cases/materials.service';
import {
  CreateMaterialDto,
  UpdateMaterialDto,
  CreateCategoryDto,
  FilterMaterialDto,
} from './application/dtos/material.dto';
import { Roles } from '../../common/decorators';
import { PaginationDto } from '../../common/pipes/pagination.dto';

@ApiTags('Materials')
@ApiBearerAuth()
@Controller('materials')
export class MaterialsController {
  constructor(private readonly materialsService: MaterialsService) {}

  // ── Categories ─────────────────────────────────────────────

  @Post('categories')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Create a material category' })
  createCategory(@Body() dto: CreateCategoryDto) {
    return this.materialsService.createCategory(dto);
  }

  @Get('categories')
  @ApiOperation({ summary: 'List all material categories' })
  findAllCategories() {
    return this.materialsService.findAllCategories();
  }

  @Get('categories/:id')
  @ApiOperation({ summary: 'Get a category with its materials' })
  @ApiParam({ name: 'id', type: String })
  findOneCategory(@Param('id') id: string) {
    return this.materialsService.findOneCategory(id);
  }

  // ── Materials ──────────────────────────────────────────────

  @Post()
  @Roles(Role.ADMIN, Role.SUPER_ADMIN, Role.WAREHOUSE_MANAGER)
  @ApiOperation({ summary: 'Create a new material with dynamic measurement type' })
  create(@Body() dto: CreateMaterialDto) {
    return this.materialsService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List materials with filtering and pagination' })
  findAll(@Query() filters: FilterMaterialDto, @Query() pagination: PaginationDto) {
    return this.materialsService.findAll(filters, pagination);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get material details including inventory by warehouse' })
  @ApiParam({ name: 'id', type: String })
  findOne(@Param('id') id: string) {
    return this.materialsService.findOne(id);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN, Role.WAREHOUSE_MANAGER)
  @ApiOperation({ summary: 'Update a material' })
  update(@Param('id') id: string, @Body() dto: UpdateMaterialDto) {
    return this.materialsService.update(id, dto);
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Soft-delete a material' })
  remove(@Param('id') id: string) {
    return this.materialsService.remove(id);
  }
}
