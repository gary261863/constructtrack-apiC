import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { IsString, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { PrismaService } from '../../../../prisma/prisma.service';

export class CreateWarehouseDto {
  @ApiProperty({ example: 'Almacén Central' })
  @IsString()
  name: string;

  @ApiProperty({ example: 'WH-001' })
  @IsString()
  code: string;

  @ApiPropertyOptional({ example: 'Km 5 Carretera Norte' })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;
}

export class UpdateWarehouseDto extends PartialType(CreateWarehouseDto) {}

@Injectable()
export class WarehousesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateWarehouseDto) {
    const existing = await this.prisma.warehouse.findUnique({ where: { code: dto.code } });
    if (existing) throw new ConflictException(`Warehouse code "${dto.code}" already exists`);
    return this.prisma.warehouse.create({ data: dto });
  }

  async findAll() {
    return this.prisma.warehouse.findMany({
      where: { isActive: true },
      include: { _count: { select: { inventory: true, movements: true } } },
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: string) {
    const warehouse = await this.prisma.warehouse.findUnique({
      where: { id },
      include: {
        inventory: {
          include: {
            material: { select: { id: true, name: true, code: true, defaultUnit: true, measurementType: true } },
          },
          orderBy: { material: { name: 'asc' } },
        },
      },
    });
    if (!warehouse) throw new NotFoundException(`Warehouse ${id} not found`);
    return warehouse;
  }

  async update(id: string, dto: UpdateWarehouseDto) {
    await this.findOne(id);
    return this.prisma.warehouse.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.warehouse.update({ where: { id }, data: { isActive: false } });
  }
}
