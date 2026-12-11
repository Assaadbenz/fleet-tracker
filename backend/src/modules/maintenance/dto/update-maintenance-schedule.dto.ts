import { Transform, Type } from 'class-transformer';
import { IsDate, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min, ValidateIf } from 'class-validator';

/** All fields optional. Send `null` for an interval to remove it. */
export class UpdateMaintenanceScheduleDto {
  @IsOptional()
  @IsString()
  @Transform(({ value }: { value: string }) => value?.trim())
  @IsNotEmpty({ message: 'serviceName cannot be empty' })
  @MaxLength(120)
  serviceName?: string;

  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsInt({ message: 'intervalKm must be an integer' })
  @Min(1, { message: 'intervalKm must be at least 1 km' })
  intervalKm?: number | null;

  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsInt({ message: 'intervalMonths must be an integer' })
  @Min(1, { message: 'intervalMonths must be at least 1 month' })
  intervalMonths?: number | null;

  @IsOptional()
  @IsInt({ message: 'lastServiceMileage must be an integer' })
  @Min(0, { message: 'lastServiceMileage cannot be negative' })
  lastServiceMileage?: number;

  @IsOptional()
  @Type(() => Date)
  @IsDate({ message: 'lastServiceDate must be a valid ISO date' })
  lastServiceDate?: Date;
}
