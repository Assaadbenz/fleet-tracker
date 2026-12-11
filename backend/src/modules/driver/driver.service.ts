import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateDriverDto, UpdateDriverDto } from './dto/driver.dto';

const DRIVER_INCLUDE = {
  vehicle: { select: { id: true, plateNumber: true, make: true, model: true } },
} as const;

@Injectable()
export class DriverService {
  constructor(private readonly prisma: PrismaService) {}

  list(tenantId: string) {
    return this.prisma.driver.findMany({
      where: { tenantId },
      include: DRIVER_INCLUDE,
      orderBy: { name: 'asc' },
    });
  }

  async create(tenantId: string, dto: CreateDriverDto) {
    await this.assertVehicle(tenantId, dto.vehicleId);
    return this.prisma.driver.create({
      data: {
        tenantId,
        name: dto.name,
        phone: dto.phone || null,
        licenseNumber: dto.licenseNumber || null,
        licenseExpiry: dto.licenseExpiry ?? null,
        vehicleId: dto.vehicleId ?? null,
        notes: dto.notes?.trim() || null,
      },
      include: DRIVER_INCLUDE,
    });
  }

  async update(tenantId: string, id: string, dto: UpdateDriverDto) {
    const existing = await this.prisma.driver.findFirst({ where: { id, tenantId } });
    if (!existing) {
      throw new NotFoundException('Chauffeur introuvable');
    }
    await this.assertVehicle(tenantId, dto.vehicleId);

    // undefined = leave unchanged; null / '' = clear.
    const clearable = (v: string | null | undefined) => (v === undefined ? undefined : v?.trim() || null);
    return this.prisma.driver.update({
      where: { id: existing.id },
      data: {
        name: dto.name,
        phone: clearable(dto.phone),
        licenseNumber: clearable(dto.licenseNumber),
        licenseExpiry: dto.licenseExpiry,
        vehicleId: dto.vehicleId,
        notes: clearable(dto.notes),
      },
      include: DRIVER_INCLUDE,
    });
  }

  async remove(tenantId: string, id: string) {
    const existing = await this.prisma.driver.findFirst({ where: { id, tenantId } });
    if (!existing) {
      throw new NotFoundException('Chauffeur introuvable');
    }
    await this.prisma.driver.delete({ where: { id: existing.id } });
    return { deleted: true };
  }

  private async assertVehicle(tenantId: string, vehicleId: string | null | undefined) {
    if (!vehicleId) return;
    const vehicle = await this.prisma.vehicle.findFirst({ where: { id: vehicleId, tenantId }, select: { id: true } });
    if (!vehicle) {
      throw new BadRequestException('Véhicule introuvable');
    }
  }
}
