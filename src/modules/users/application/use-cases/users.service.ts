import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { IsEnum, IsOptional, IsString, IsBoolean } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../../../prisma/prisma.service';
import { PaginationDto, paginate, getPaginationParams } from '../../../../common/pipes/pagination.dto';

export class UpdateUserDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  firstName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  lastName?: string;

  @ApiPropertyOptional({ enum: Role })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class ChangePasswordDto {
  @IsString()
  currentPassword: string;

  @IsString()
  newPassword: string;
}

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  private readonly safeSelect = {
    id: true,
    email: true,
    firstName: true,
    lastName: true,
    role: true,
    isActive: true,
    createdAt: true,
    updatedAt: true,
  };

  async findAll(pagination: PaginationDto) {
    const { skip, take } = getPaginationParams(pagination.page ?? 1, pagination.limit ?? 20);
    const [data, total] = await Promise.all([
      this.prisma.user.findMany({ skip, take, select: this.safeSelect, orderBy: { createdAt: 'desc' } }),
      this.prisma.user.count(),
    ]);
    return paginate(data, total, pagination.page ?? 1, pagination.limit ?? 20);
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id }, select: this.safeSelect });
    if (!user) throw new NotFoundException(`User ${id} not found`);
    return user;
  }

  async update(id: string, dto: UpdateUserDto, requestingUserId: string, requestingRole: Role) {
    await this.findOne(id);
    // Only SUPER_ADMIN can change roles
    if (dto.role && requestingRole !== Role.SUPER_ADMIN) {
      throw new ForbiddenException('Only SUPER_ADMIN can change user roles');
    }
    return this.prisma.user.update({
      where: { id },
      data: dto,
      select: this.safeSelect,
    });
  }

  async changePassword(id: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException(`User ${id} not found`);

    const isValid = await bcrypt.compare(dto.currentPassword, user.password);
    if (!isValid) throw new ForbiddenException('Current password is incorrect');

    const newHash = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.user.update({ where: { id }, data: { password: newHash } });
    return { message: 'Password changed successfully' };
  }

  async deactivate(id: string) {
    await this.findOne(id);
    return this.prisma.user.update({ where: { id }, data: { isActive: false }, select: this.safeSelect });
  }
}
