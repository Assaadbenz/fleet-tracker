import { Injectable } from '@nestjs/common';
import { Prisma, VehicleStatus, WorkOrderStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

const round2 = (n: number) => Math.round(n * 100) / 100;

interface MonthRow {
  month: Date;
  amount: Prisma.Decimal | number | null;
}

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Fleet KPIs. Every figure is computed by the database, not in memory. */
  async getOverview(tenantId: string) {
    const [statusGroups, woGroups, maintenanceSum, fuelSum, mileageRange] = await Promise.all([
      this.prisma.vehicle.groupBy({
        by: ['status'],
        where: { tenantId },
        _count: { _all: true },
        _sum: { currentMileage: true },
      }),
      this.prisma.workOrder.groupBy({ by: ['status'], where: { tenantId }, _count: { _all: true } }),
      this.prisma.workOrder.aggregate({ where: { tenantId }, _sum: { cost: true } }),
      this.prisma.fuelLog.aggregate({ where: { tenantId }, _sum: { totalCost: true, liters: true } }),
      // km driven while tracked = last reading - first reading, per vehicle.
      this.prisma.mileageLog.groupBy({
        by: ['vehicleId'],
        where: { tenantId },
        _min: { mileage: true },
        _max: { mileage: true },
      }),
    ]);

    const count = (s: VehicleStatus) => statusGroups.find((g) => g.status === s)?._count._all ?? 0;
    const total = statusGroups.reduce((s, g) => s + g._count._all, 0);
    const totalOdometer = statusGroups.reduce((s, g) => s + (g._sum.currentMileage ?? 0), 0);
    const woCount = (s: WorkOrderStatus) => woGroups.find((g) => g.status === s)?._count._all ?? 0;

    const kmDriven = mileageRange.reduce((s, r) => s + ((r._max.mileage ?? 0) - (r._min.mileage ?? 0)), 0);
    const maintenanceCost = Number(maintenanceSum._sum.cost ?? 0);
    const fuelCost = Number(fuelSum._sum.totalCost ?? 0);
    const operational = maintenanceCost + fuelCost;
    const active = count(VehicleStatus.ACTIVE);
    const inService = total - count(VehicleStatus.INACTIVE);

    return {
      fleet: {
        total,
        active,
        maintenance: count(VehicleStatus.MAINTENANCE),
        inactive: count(VehicleStatus.INACTIVE),
        /** Share of non-retired vehicles that are on the road. */
        availabilityRate: inService > 0 ? Math.round((active / inService) * 1000) / 10 : null,
        totalOdometerKm: totalOdometer,
        kmDriven,
      },
      costs: {
        maintenance: round2(maintenanceCost),
        fuel: round2(fuelCost),
        total: round2(operational),
        /** null until there is at least one km of tracked driving. */
        perKm: kmDriven > 0 ? Math.round((operational / kmDriven) * 100) / 100 : null,
      },
      fuel: { liters: round2(Number(fuelSum._sum.liters ?? 0)) },
      workOrders: {
        pending: woCount(WorkOrderStatus.PENDING),
        inProgress: woCount(WorkOrderStatus.IN_PROGRESS),
        completed: woCount(WorkOrderStatus.COMPLETED),
      },
    };
  }

  /** Monthly fuel and maintenance spend for the last `months` months (oldest first, gaps filled with 0). */
  async getMonthlyCosts(tenantId: string, months = 12) {
    // Months are bucketed in UTC, matching how timestamps are stored.
    const now = new Date();
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1), 1));

    const [fuelRows, maintenanceRows] = await Promise.all([
      this.prisma.$queryRaw<MonthRow[]>`
        SELECT date_trunc('month', recorded_at) AS month, SUM(total_cost) AS amount
        FROM fuel_logs
        WHERE tenant_id = ${tenantId} AND recorded_at >= ${start}
        GROUP BY 1`,
      this.prisma.$queryRaw<MonthRow[]>`
        SELECT date_trunc('month', COALESCE(performed_at, created_at)) AS month, SUM(cost) AS amount
        FROM work_orders
        WHERE tenant_id = ${tenantId} AND COALESCE(performed_at, created_at) >= ${start}
        GROUP BY 1`,
    ]);

    const key = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    const fuel = new Map(fuelRows.map((r) => [key(new Date(r.month)), Number(r.amount ?? 0)]));
    const maintenance = new Map(maintenanceRows.map((r) => [key(new Date(r.month)), Number(r.amount ?? 0)]));

    return Array.from({ length: months }, (_, i) => {
      const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i, 1));
      const k = key(d);
      return { month: k, fuel: round2(fuel.get(k) ?? 0), maintenance: round2(maintenance.get(k) ?? 0) };
    });
  }

  /** Total spend per vehicle (fuel + maintenance), highest first. */
  async getCostsByVehicle(tenantId: string) {
    const [vehicles, fuel, maintenance] = await Promise.all([
      this.prisma.vehicle.findMany({
        where: { tenantId },
        select: { id: true, plateNumber: true, make: true, model: true },
      }),
      this.prisma.fuelLog.groupBy({ by: ['vehicleId'], where: { tenantId }, _sum: { totalCost: true } }),
      this.prisma.workOrder.groupBy({ by: ['vehicleId'], where: { tenantId }, _sum: { cost: true } }),
    ]);

    const fuelBy = new Map(fuel.map((f) => [f.vehicleId, Number(f._sum.totalCost ?? 0)]));
    const maintBy = new Map(maintenance.map((m) => [m.vehicleId, Number(m._sum.cost ?? 0)]));

    return vehicles
      .map((v) => {
        const f = fuelBy.get(v.id) ?? 0;
        const m = maintBy.get(v.id) ?? 0;
        return { vehicle: v, fuel: round2(f), maintenance: round2(m), total: round2(f + m) };
      })
      .sort((a, b) => b.total - a.total);
  }
}
