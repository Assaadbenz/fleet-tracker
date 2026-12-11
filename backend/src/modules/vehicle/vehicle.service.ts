import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, VehicleStatus } from '@prisma/client';
import { toCsv } from '../../common/csv';
import { PrismaService } from '../../prisma/prisma.service';
import { computeFuelEconomy } from '../fuel/fuel-math';
import { compareByUrgency, computeScheduleStatus, ScheduleStatus } from '../maintenance/maintenance-status';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { UpdateVehicleDto } from './dto/update-vehicle.dto';
import { OPEN_WORK_ORDER_STATUSES, syncVehicleStatus } from './vehicle-status.util';

@Injectable()
export class VehicleService {
  constructor(private readonly prisma: PrismaService) {}

  async createVehicle(tenantId: string, userId: string, dto: CreateVehicleDto) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const vehicle = await tx.vehicle.create({
          data: {
            vin: dto.vin,
            plateNumber: dto.plateNumber,
            make: dto.make,
            model: dto.model,
            year: dto.year,
            currentMileage: dto.currentMileage ?? 0,
            status: VehicleStatus.ACTIVE,
            tenantId,
          },
        });
        // Starting odometer reading, so km-driven figures have a baseline.
        if (vehicle.currentMileage > 0) {
          await tx.mileageLog.create({
            data: { tenantId, vehicleId: vehicle.id, recordedByUserId: userId, mileage: vehicle.currentMileage },
          });
        }
        return vehicle;
      });
    } catch (error) {
      throw this.mapUniqueError(error);
    }
  }

  /** Fleet list with each vehicle's most urgent upcoming service. */
  async listVehicles(tenantId: string, status?: VehicleStatus) {
    const vehicles = await this.prisma.vehicle.findMany({
      where: { tenantId, ...(status ? { status } : {}) },
      include: {
        maintenanceSchedules: {
          select: {
            id: true,
            serviceName: true,
            intervalKm: true,
            intervalMonths: true,
            nextDueMileage: true,
            nextDueDate: true,
          },
        },
        drivers: { select: { id: true, name: true } },
        _count: { select: { workOrders: { where: { status: { in: OPEN_WORK_ORDER_STATUSES } } } } },
      },
      orderBy: { plateNumber: 'asc' },
    });

    return vehicles.map(({ maintenanceSchedules, _count, ...v }) => {
      const nextService =
        maintenanceSchedules
          .map((s) => ({ id: s.id, serviceName: s.serviceName, status: computeScheduleStatus(s, v.currentMileage) }))
          .sort((a, b) => compareByUrgency(a.status, b.status))[0] ?? null;
      return { ...v, openWorkOrders: _count.workOrders, scheduleCount: maintenanceSchedules.length, nextService };
    });
  }

  async getVehicleById(tenantId: string, vehicleId: string) {
    const vehicle = await this.prisma.vehicle.findFirst({
      where: { id: vehicleId, tenantId },
      include: {
        maintenanceSchedules: { orderBy: { createdAt: 'asc' } },
        workOrders: {
          orderBy: { createdAt: 'desc' },
          take: 20,
          include: { schedule: { select: { id: true, serviceName: true } } },
        },
        mileageLogs: { orderBy: { recordedAt: 'desc' }, take: 20 },
        fuelLogs: { orderBy: { recordedAt: 'desc' }, take: 20 },
        drivers: { select: { id: true, name: true, phone: true } },
      },
    });

    if (!vehicle) {
      throw new NotFoundException('Véhicule introuvable');
    }

    const [allFuel, maintenanceCost] = await Promise.all([
      this.prisma.fuelLog.findMany({
        where: { tenantId, vehicleId },
        select: { odometer: true, liters: true, totalCost: true, fullTank: true },
      }),
      this.prisma.workOrder.aggregate({ where: { tenantId, vehicleId }, _sum: { cost: true } }),
    ]);

    const schedules = vehicle.maintenanceSchedules
      .map((s) => ({ ...s, status: computeScheduleStatus(s, vehicle.currentMileage) as ScheduleStatus }))
      .sort((a, b) => compareByUrgency(a.status, b.status));

    return {
      ...vehicle,
      maintenanceSchedules: schedules,
      fuelEconomy: computeFuelEconomy(
        allFuel.map((f) => ({
          odometer: f.odometer,
          liters: Number(f.liters),
          totalCost: Number(f.totalCost),
          fullTank: f.fullTank,
        })),
      ),
      totalMaintenanceCost: Number(maintenanceCost._sum.cost ?? 0),
    };
  }

  async updateVehicle(tenantId: string, vehicleId: string, dto: UpdateVehicleDto) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const existing = await tx.vehicle.findFirst({ where: { id: vehicleId, tenantId } });
        if (!existing) {
          throw new NotFoundException('Véhicule introuvable');
        }

        await tx.vehicle.update({
          where: { id: existing.id },
          data: {
            plateNumber: dto.plateNumber,
            vin: dto.vin,
            make: dto.make,
            model: dto.model,
            year: dto.year,
            status: dto.status,
          },
        });
        // Re-activating a vehicle with open work orders puts it back in MAINTENANCE.
        return syncVehicleStatus(tx, tenantId, existing.id);
      });
    } catch (error) {
      throw this.mapUniqueError(error);
    }
  }

  async deleteVehicle(tenantId: string, vehicleId: string) {
    const existing = await this.prisma.vehicle.findFirst({ where: { id: vehicleId, tenantId } });
    if (!existing) {
      throw new NotFoundException('Véhicule introuvable');
    }
    await this.prisma.vehicle.delete({ where: { id: existing.id } });
    return { deleted: true };
  }

  async exportVehiclesCsv(tenantId: string): Promise<string> {
    const vehicles = await this.prisma.vehicle.findMany({
      where: { tenantId },
      orderBy: { plateNumber: 'asc' },
    });

    const headers = ['Immatriculation', 'VIN', 'Marque', 'Modele', 'Annee', 'Kilometrage', 'Statut', 'Ajoute_le'];
    const rows = vehicles.map((v) => [
      v.plateNumber,
      v.vin,
      v.make,
      v.model,
      v.year,
      v.currentMileage,
      v.status,
      v.createdAt.toISOString(),
    ]);
    return toCsv([headers, ...rows]);
  }

  private mapUniqueError(error: unknown): unknown {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const target = String((error.meta?.target as string[] | undefined)?.join(',') ?? '');
      if (target.includes('vin')) return new ConflictException('Un véhicule avec ce VIN existe déjà');
      return new ConflictException('Un véhicule avec cette immatriculation existe déjà');
    }
    return error;
  }
}
