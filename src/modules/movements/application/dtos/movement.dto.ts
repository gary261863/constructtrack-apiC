import {
  IsString, IsEnum, IsNumber, IsOptional, IsUUID, IsDateString, Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MovementType, MeasurementUnit } from '@prisma/client';

export class CreateMovementDto {
  @ApiProperty({ description: 'Material ID', example: 'uuid' })
  @IsUUID()
  materialId: string;

  @ApiProperty({ description: 'Source warehouse ID', example: 'uuid' })
  @IsUUID()
  warehouseId: string;

  @ApiPropertyOptional({ description: 'Destination warehouse (only for TRANSFER type)' })
  @IsOptional()
  @IsUUID()
  destinationWarehouseId?: string;

  @ApiProperty({ enum: MovementType, example: MovementType.EXIT })
  @IsEnum(MovementType)
  type: MovementType;

  @ApiProperty({ example: 500, description: 'Quantity in the specified unit' })
  @IsNumber()
  @Min(0.0001)
  quantity: number;

  @ApiProperty({ enum: MeasurementUnit, example: MeasurementUnit.KILOGRAM })
  @IsEnum(MeasurementUnit)
  unit: MeasurementUnit;

  @ApiPropertyOptional({ description: 'Project ID for traceability' })
  @IsOptional()
  @IsUUID()
  projectId?: string;

  @ApiPropertyOptional({ description: 'Cost center ID for traceability' })
  @IsOptional()
  @IsUUID()
  costCenterId?: string;

  @ApiPropertyOptional({ example: 'FACT-2024-0012', description: 'Reference document number' })
  @IsOptional()
  @IsString()
  referenceDoc?: string;

  @ApiPropertyOptional({ example: 'Hormigonado zapatas eje A-B' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({ description: 'Movement date (defaults to now)' })
  @IsOptional()
  @IsDateString()
  movementDate?: string;
}

export class ApproveMovementDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class FilterMovementDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  materialId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  warehouseId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  projectId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  costCenterId?: string;

  @ApiPropertyOptional({ enum: MovementType })
  @IsOptional()
  @IsEnum(MovementType)
  type?: MovementType;

  @ApiPropertyOptional({ example: '2024-01-01' })
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiPropertyOptional({ example: '2024-12-31' })
  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  requestedById?: string;
}
