import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { IsString, IsOptional, IsEnum, IsDateString, IsNumber } from 'class-validator';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { ProjectStatus } from '@prisma/client';
import { PrismaService } from '../../../../prisma/prisma.service';

export class CreateProjectDto {
  @ApiProperty({ example: 'Torre Empresarial Norte' })
  @IsString()
  name: string;

  @ApiProperty({ example: 'PROJ-2024-001' })
  @IsString()
  code: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ enum: ProjectStatus })
  @IsOptional()
  @IsEnum(ProjectStatus)
  status?: ProjectStatus;

  @ApiPropertyOptional({ example: '2024-01-15' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ example: '2025-12-31' })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({ example: 5000000 })
  @IsOptional()
  @IsNumber()
  budget?: number;
}

export class UpdateProjectDto extends PartialType(CreateProjectDto) {}

export class CreateCostCenterDto {
  @ApiProperty({ example: 'Estructura y Cimentación' })
  @IsString()
  name: string;

  @ApiProperty({ example: 'CC-001-STRUCT' })
  @IsString()
  code: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ description: 'Project ID' })
  @IsString()
  projectId: string;
}

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async createProject(dto: CreateProjectDto) {
    const existing = await this.prisma.project.findUnique({ where: { code: dto.code } });
    if (existing) throw new ConflictException(`Project code "${dto.code}" already exists`);
    return this.prisma.project.create({
      data: {
        ...dto,
        startDate: dto.startDate ? new Date(dto.startDate) : undefined,
        endDate: dto.endDate ? new Date(dto.endDate) : undefined,
      },
      include: { _count: { select: { costCenters: true, movements: true } } },
    });
  }

  async findAllProjects() {
    return this.prisma.project.findMany({
      include: {
        costCenters: true,
        _count: { select: { movements: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOneProject(id: string) {
    const project = await this.prisma.project.findUnique({
      where: { id },
      include: {
        costCenters: {
          include: { _count: { select: { movements: true } } },
        },
      },
    });
    if (!project) throw new NotFoundException(`Project ${id} not found`);
    return project;
  }

  async updateProject(id: string, dto: UpdateProjectDto) {
    await this.findOneProject(id);
    return this.prisma.project.update({
      where: { id },
      data: {
        ...dto,
        startDate: dto.startDate ? new Date(dto.startDate) : undefined,
        endDate: dto.endDate ? new Date(dto.endDate) : undefined,
      },
    });
  }

  async createCostCenter(dto: CreateCostCenterDto) {
    const project = await this.prisma.project.findUnique({ where: { id: dto.projectId } });
    if (!project) throw new NotFoundException(`Project ${dto.projectId} not found`);

    const existing = await this.prisma.costCenter.findUnique({ where: { code: dto.code } });
    if (existing) throw new ConflictException(`Cost center code "${dto.code}" already exists`);

    return this.prisma.costCenter.create({ data: dto, include: { project: true } });
  }

  async findAllCostCenters(projectId?: string) {
    return this.prisma.costCenter.findMany({
      where: projectId ? { projectId } : undefined,
      include: {
        project: { select: { id: true, name: true, code: true } },
        _count: { select: { movements: true } },
      },
      orderBy: { name: 'asc' },
    });
  }
}
