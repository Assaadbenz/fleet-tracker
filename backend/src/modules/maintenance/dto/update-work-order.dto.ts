import { Transform, Type } from 'class-transformer';
import { IsDate, IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { WorkOrderStatus } from '@prisma/client';

export class UpdateWorkOrderDto {
  @IsOptional()
  @IsString()
  @Transform(({ value }: { value: string }) => value?.trim())
  @IsNotEmpty({ message: 'title cannot be empty' })
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @IsOptional()
  @IsEnum(WorkOrderStatus, { message: 'status must be PENDING, IN_PROGRESS, or COMPLETED' })
  status?: WorkOrderStatus;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'cost must be a valid amount' })
  @Min(0, { message: 'cost cannot be negative' })
  cost?: number;

  @IsOptional()
  @Type(() => Date)
  @IsDate({ message: 'performedAt must be a valid ISO date' })
  performedAt?: Date;
}
