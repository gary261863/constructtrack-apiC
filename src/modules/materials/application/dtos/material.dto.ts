import { IsString, IsEnum, IsOptional, IsNumber, IsBoolean, IsObject, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { MeasurementType, MeasurementUnit } from '@prisma/client';

export class CreateMaterialDto {
  @ApiProperty({ example: 'Cemento Portland IP-40' })
  @IsString()
  name: string;

  @ApiProperty({ example: 'MAT-CEM-001' })
  @IsString()
  code: string;

  @ApiPropertyOptional({ example: 'Cemento tipo Portland resistencia 40 MPa' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: 'uuid-of-category' })
  @IsString()
  categoryId: string;

  @ApiProperty({ enum: MeasurementType, example: MeasurementType.WEIGHT })
  @IsEnum(MeasurementType)
  measurementType: MeasurementType;

  @ApiProperty({ enum: MeasurementUnit, example: MeasurementUnit.KILOGRAM })
  @IsEnum(MeasurementUnit)
  defaultUnit: MeasurementUnit;

  @ApiPropertyOptional({ example: 0.888, description: 'kg per unit (for COUNT type)' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  unitWeight?: number;

  @ApiPropertyOptional({ example: 0.001, description: 'm3 per unit (for COUNT type)' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  unitVolume?: number;

  @ApiPropertyOptional({
    example: { brand: 'FANCESA', type: 'Portland IP', resistance: '40 MPa' },
    description: 'Dynamic custom attributes (flexible JSON)',
  })
  @IsOptional()
  @IsObject()
  attributes?: Record<string, any>;

  @ApiPropertyOptional({ example: 0.85, description: 'Cost per default unit' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  unitCost?: number;
}

export class UpdateMaterialDto extends PartialType(CreateMaterialDto) {}

export class CreateCategoryDto {
  @ApiProperty({ example: 'Cementos y Aglomerantes' })
  @IsString()
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: '#94A3B8' })
  @IsOptional()
  @IsString()
  color?: string;

  @ApiPropertyOptional({ example: 'package' })
  @IsOptional()
  @IsString()
  icon?: string;
}

export class FilterMaterialDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  categoryId?: string;

  @ApiPropertyOptional({ enum: MeasurementType })
  @IsOptional()
  @IsEnum(MeasurementType)
  measurementType?: MeasurementType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
