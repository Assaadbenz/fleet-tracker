import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { VehicleStatus } from '@prisma/client';

export class UpdateVehicleDto {
  @IsOptional()
  @IsString()
  @Transform(({ value }: { value: string }) => value?.trim().toUpperCase())
  @IsNotEmpty()
  @MaxLength(32)
  plateNumber?: string;

  @IsOptional()
  @IsString()
  @Transform(({ value }: { value: string }) => value?.trim().toUpperCase())
  @IsNotEmpty()
  @MaxLength(32)
  vin?: string;

  @IsOptional()
  @IsString()
  @Transform(({ value }: { value: string }) => value?.trim())
  @IsNotEmpty()
  @MaxLength(60)
  make?: string;

  @IsOptional()
  @IsString()
  @Transform(({ value }: { value: string }) => value?.trim())
  @IsNotEmpty()
  @MaxLength(60)
  model?: string;

  @IsOptional()
  @IsInt()
  @Min(1950)
  @Max(new Date().getFullYear() + 2)
  year?: number;

  /**
   * Only ACTIVE / INACTIVE can be set by hand. MAINTENANCE follows open work
   * orders automatically.
   */
  @IsOptional()
  @IsIn([VehicleStatus.ACTIVE, VehicleStatus.INACTIVE], { message: 'status must be ACTIVE or INACTIVE' })
  status?: VehicleStatus;
}
