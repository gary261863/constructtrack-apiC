import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../../../prisma/prisma.service';
import {
  CreateMaterialDto,
  UpdateMaterialDto,
  CreateCategoryDto,
  FilterMaterialDto,
} from '../dtos/material.dto';
import { PaginationDto, paginate, getPaginationParams } from '../../../../common/pipes/pagination.dto';

@Injectable()
export class MaterialsService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Categories ─────────────────────────────────────────────

  async createCategory(dto: CreateCategoryDto) {
    const existing = await this.prisma.materialCategory.findUnique({ where: { name: dto.name } });
    if (existing) throw new ConflictException(`Category "${dto.name}" already exists`);
    return this.prisma.materialCategory.create({ data: dto });
  }

  async findAllCategories() {
    return this.prisma.materialCategory.findMany({
      include: { _count: { select: { materials: true } } },
      orderBy: { name: 'asc' },
    });
  }

  async findOneCategory(id: string) {
    const category = await this.prisma.materialCategory.findUnique({
      where: { id },
      include: { materials: { where: { isActive: true }, select: { id: true, name: true, code: true } } },
    });
    if (!category) throw new NotFoundException(`Category ${id} not found`);
    return category;
  }

  // ── Materials ──────────────────────────────────────────────

  async create(dto: CreateMaterialDto) {
    const existing = await this.prisma.material.findUnique({ where: { code: dto.code } });
    if (existing) throw new ConflictException(`Material code "${dto.code}" already exists`);

    await this.findOneCategory(dto.categoryId); // validate category exists

    return this.prisma.material.create({
      data: dto,
      include: { category: true },
    });
  }

  async findAll(filters: FilterMaterialDto, pagination: PaginationDto) {
    const { skip, take } = getPaginationParams(pagination.page ?? 1, pagination.limit ?? 20);

    const where: any = {};
    if (filters.search) {
      where.OR = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { code: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
      ];
    }
    if (filters.categoryId) where.categoryId = filters.categoryId;
    if (filters.measurementType) where.measurementType = filters.measurementType;
    if (filters.isActive !== undefined) where.isActive = filters.isActive;

    const [data, total] = await Promise.all([
      this.prisma.material.findMany({
        where,
        skip,
        take,
        include: { category: { select: { id: true, name: true, color: true, icon: true } } },
        orderBy: { name: 'asc' },
      }),
      this.prisma.material.count({ where }),
    ]);

    return paginate(data, total, pagination.page ?? 1, pagination.limit ?? 20);
  }

  async findOne(id: string) {
    const material = await this.prisma.material.findUnique({
      where: { id },
      include: {
        category: true,
        inventory: {
          include: { warehouse: { select: { id: true, name: true, code: true } } },
        },
        alertRules: true,
      },
    });
    if (!material) throw new NotFoundException(`Material ${id} not found`);
    return material;
  }

  async update(id: string, dto: UpdateMaterialDto) {
    await this.findOne(id);
    if (dto.code) {
      const existing = await this.prisma.material.findFirst({
        where: { code: dto.code, NOT: { id } },
      });
      if (existing) throw new ConflictException(`Code "${dto.code}" is already taken`);
    }
    return this.prisma.material.update({
      where: { id },
      data: dto,
      include: { category: true },
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    // Soft delete
    return this.prisma.material.update({
      where: { id },
      data: { isActive: false },
    });
  }

  async findByCode(code: string) {
    const material = await this.prisma.material.findUnique({
      where: { code },
      include: { category: true },
    });
    if (!material) throw new NotFoundException(`Material with code "${code}" not found`);
    return material;
  }
}
