import { Controller, Get, Post, Patch, Body, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import {
  ProjectsService,
  CreateProjectDto,
  UpdateProjectDto,
  CreateCostCenterDto,
} from './application/use-cases/projects.service';
import { Roles } from '../../common/decorators';

@ApiTags('Projects')
@ApiBearerAuth()
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Post()
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Create a project' })
  createProject(@Body() dto: CreateProjectDto) {
    return this.projectsService.createProject(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all projects with cost center and movement counts' })
  findAllProjects() {
    return this.projectsService.findAllProjects();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get project detail with cost centers' })
  findOneProject(@Param('id') id: string) {
    return this.projectsService.findOneProject(id);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Update a project' })
  updateProject(@Param('id') id: string, @Body() dto: UpdateProjectDto) {
    return this.projectsService.updateProject(id, dto);
  }

  @Post('cost-centers')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN, Role.WAREHOUSE_MANAGER)
  @ApiOperation({ summary: 'Create a cost center within a project' })
  createCostCenter(@Body() dto: CreateCostCenterDto) {
    return this.projectsService.createCostCenter(dto);
  }

  @Get('cost-centers/list')
  @ApiOperation({ summary: 'List all cost centers, optionally filtered by project' })
  @ApiQuery({ name: 'projectId', required: false })
  findAllCostCenters(@Query('projectId') projectId?: string) {
    return this.projectsService.findAllCostCenters(projectId);
  }
}
