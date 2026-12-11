import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { MaintenanceService } from '../maintenance/maintenance.service';
import { CreateFuelLogDto } from './dto/create-fuel-log.dto';
import { computeFuelEconomy } from './fuel-math';

@Injectable()
export class FuelService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly maintenanceService: MaintenanceService,
  ) {}

  async createFuelLog(tenantId: string, userId: string, dto: CreateFuelLogDto) {
    if (dto.recordedAt && dto.recordedAt.getTime() > Date.now() + 5 * 60_000) {
      throw new BadRequestException('La date du plein ne peut pas être dans le futur');
    }

    const { fuelLog, advanced } = await this.prisma.$transaction(async (tx) => {
      const vehicle = await tx.vehicle.findFirst({ where: { id: dto.vehicleId, tenantId } });
      if (!vehicle) {
        throw new NotFoundException('Véhicule introuvable');
      }

      // A lower odometer is only allowed for an older receipt entered with its date.
      if (dto.odometer < vehicle.currentMileage && !dto.recordedAt) {
        throw new BadRequestException(
          `Le compteur (${dto.odometer} km) est inférieur au dernier relevé (${vehicle.currentMileage} km). ` +
            `Pour un ancien ticket, indiquez sa date.`,
        );
      }

      const recordedAt = dto.recordedAt ?? new Date();
      const log = await tx.fuelLog.create({
        data: {
          vehicleId: vehicle.id,
          recordedByUserId: userId,
          tenantId,
          liters: dto.liters,
          totalCost: dto.totalCost,
          odometer: dto.odometer,
          fuelType: dto.fuelType ?? 'DIESEL',
          fullTank: dto.fullTank ?? true,
          stationName: dto.stationName || null,
          recordedAt,
        },
      });

      const moved = dto.odometer > vehicle.currentMileage;
      if (moved) {
        await tx.vehicle.update({ where: { id: vehicle.id }, data: { currentMileage: dto.odometer } });
        await tx.mileageLog.create({
          data: { vehicleId: vehicle.id, recordedByUserId: userId, tenantId, mileage: dto.odometer, recordedAt },
        });
      }
      return { fuelLog: log, advanced: moved };
    });

    // The odometer moved: services may now be due.
    if (advanced) {
      await this.maintenanceService.checkVehicleDue(tenantId, dto.vehicleId);
    }
    return fuelLog;
  }

  async listFuelLogs(tenantId: string, vehicleId?: string) {
    return this.prisma.fuelLog.findMany({
      where: { tenantId, ...(vehicleId ? { vehicleId } : {}) },
      orderBy: [{ recordedAt: 'desc' }, { odometer: 'desc' }],
      include: { vehicle: { select: { id: true, plateNumber: true, make: true, model: true } } },
      take: 500,
    });
  }

  async deleteFuelLog(tenantId: string, fuelLogId: string) {
    const existing = await this.prisma.fuelLog.findFirst({ where: { id: fuelLogId, tenantId } });
    if (!existing) {
      throw new NotFoundException('Plein introuvable');
    }
    await this.prisma.fuelLog.delete({ where: { id: existing.id } });
    return { deleted: true };
  }

  /** Fleet totals plus consumption per vehicle. */
  async getTenantFuelSummary(tenantId: string) {
    const [logs, vehicles] = await Promise.all([
      this.prisma.fuelLog.findMany({
        where: { tenantId },
        select: { vehicleId: true, odometer: true, liters: true, totalCost: true, fullTank: true },
      }),
      this.prisma.vehicle.findMany({
        where: { tenantId },
        select: { id: true, plateNumber: true, make: true, model: true },
        orderBy: { plateNumber: 'asc' },
      }),
    ]);

    const byVehicle = new Map<string, typeof logs>();
    for (const l of logs) {
      const list = byVehicle.get(l.vehicleId) ?? [];
      list.push(l);
      byVehicle.set(l.vehicleId, list);
    }
    const toEntry = (l: (typeof logs)[number]) => ({
      odometer: l.odometer,
      liters: Number(l.liters),
      totalCost: Number(l.totalCost),
      fullTank: l.fullTank,
    });

    const perVehicle = vehicles
      .filter((v) => byVehicle.has(v.id))
      .map((v) => ({
        vehicle: v,
        refills: byVehicle.get(v.id)!.length,
        ...computeFuelEconomy(byVehicle.get(v.id)!.map(toEntry)),
      }));

    // Fleet L/100km is weighted by distance: total measured litres / total measured km.
    const measuredKm = perVehicle.reduce((s, v) => s + v.measuredKm, 0);
    const measuredLiters = perVehicle.reduce(
      (s, v) => s + (v.litersPer100Km !== null ? (v.litersPer100Km * v.measuredKm) / 100 : 0),
      0,
    );
    const totalLiters = logs.reduce((s, l) => s + Number(l.liters), 0);
    const totalCost = logs.reduce((s, l) => s + Number(l.totalCost), 0);

    return {
      totalRefills: logs.length,
      totalLiters: Math.round(totalLiters * 100) / 100,
      totalCost: Math.round(totalCost * 100) / 100,
      avgPricePerLiter: totalLiters > 0 ? Math.round((totalCost / totalLiters) * 100) / 100 : null,
      litersPer100Km: measuredKm > 0 ? Math.round((measuredLiters / measuredKm) * 1000) / 10 : null,
      perVehicle,
    };
  }
}
