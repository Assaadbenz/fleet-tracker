import { PartialType } from '@nestjs/mapped-types';
import { Transform, Type } from 'class-transformer';
import { IsDate, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, ValidateIf } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateDriverDto {
  @IsString()
  @Transform(trim)
  @IsNotEmpty({ message: 'name is required' })
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @IsString()
  @Transform(trim)
  @MaxLength(40)
  phone?: string | null;

  @IsOptional()
  @IsString()
  @Transform(trim)
  @MaxLength(40)
  licenseNumber?: string | null;

  @ValidateIf((_, v) => v !== null && v !== undefined)
  @Type(() => Date)
  @IsDate({ message: 'licenseExpiry must be a valid date' })
  licenseExpiry?: Date | null;

  /** Assigned vehicle; send null to unassign. */
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsUUID('4', { message: 'vehicleId must be a valid UUID' })
  vehicleId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

export class UpdateDriverDto extends PartialType(CreateDriverDto) {}
