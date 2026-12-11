import { Transform } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsOptional, IsString, IsUUID, MaxLength, Min } from 'class-validator';

export class CreateWorkOrderDto {
  @IsUUID('4', { message: 'vehicleId must be a valid UUID' })
  vehicleId!: string;

  @IsString()
  @Transform(({ value }: { value: string }) => value?.trim())
  @IsNotEmpty({ message: 'title is required' })
  @MaxLength(200)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'cost must be a valid amount' })
  @Min(0, { message: 'cost cannot be negative' })
  cost?: number;

  /** Optional link to the maintenance schedule this job fulfils. */
  @IsOptional()
  @IsUUID('4', { message: 'scheduleId must be a valid UUID' })
  scheduleId?: string;
}
