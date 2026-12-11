import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDate,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const FUEL_TYPES = ['DIESEL', 'ESSENCE', 'ADBLUE'] as const;

export class CreateFuelLogDto {
  @IsUUID('4', { message: 'vehicleId must be a valid UUID' })
  vehicleId!: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Max(5000, { message: 'liters looks too high (max 5000)' })
  liters!: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Max(1_000_000)
  totalCost!: number;

  @IsInt({ message: 'odometer must be a whole number of km' })
  @Min(0)
  odometer!: number;

  @IsOptional()
  @IsIn(FUEL_TYPES)
  fuelType?: (typeof FUEL_TYPES)[number];

  @IsOptional()
  @IsBoolean()
  fullTank?: boolean;

  @IsOptional()
  @IsString()
  @Transform(({ value }: { value: string }) => value?.trim())
  @MaxLength(80)
  stationName?: string;

  /** Set when entering an older receipt; defaults to now. */
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  recordedAt?: Date;
}
