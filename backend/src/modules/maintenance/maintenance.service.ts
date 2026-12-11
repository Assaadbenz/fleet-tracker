import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma, VehicleStatus, WorkOrderStatus } from '@prisma/client';
import { toCsv } from '../../common/csv';
import { PrismaService } from '../../prisma/prisma.service';
import { MaintenanceAlertPayload } from '../notifications/interfaces/notification-payload.interface';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateMaintenanceScheduleDto } from './dto/create-maintenance-schedule.dto';
import { CreateWorkOrderDto } from './dto/create-work-order.dto';
import { SubmitMileageLogDto } from './dto/submit-mileage-log.dto';
import { UpdateMaintenanceScheduleDto } from './dto/update-maintenance-schedule.dto';
import { UpdateWorkOrderDto } from './dto/update-work-order.dto';
import { OPEN_WORK_ORDER_STATUSES, syncVehicleStatus } from '../vehicle/vehicle-status.util';
import { compareByUrgency, computeScheduleStatus, nextDueAfterService } from './maintenance-status';

type Tx = Prisma.TransactionClient;

const OPEN_STATUSES = OPEN_WORK_ORDER_STATUSES;

const WORK_ORDER_INCLUDE = {
  vehicle: { select: { id: true, plateNumber: true, make: true, model: true } },
  schedule: { select: { id: true, serviceName: true } },
} satisfies Prisma.WorkOrderInclude;

@Injectable()
export class MaintenanceService {
  private readonly logger = new Logger(MaintenanceService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  // ---------------------------------------------------------------------------
  // Mileage
  // ---------------------------------------------------------------------------

  /**
   * Records an odometer reading, moves the vehicle's mileage forward and opens
   * a work order for every schedule that has become due.
   */
  async submitMileageLog(tenantId: string, userId: string, dto: SubmitMileageLogDto) {
    const recordedAt = dto.recordedAt ?? new Date();

    const result = await this.prisma.$transaction(async (tx) => {
      const vehicle = await this.findVehicleOrThrow(tx, tenantId, dto.vehicleId);

      if (dto.mileage < vehicle.currentMileage) {
        throw new BadRequestException(
          `Le kilométrage saisi (${dto.mileage} km) est inférieur au dernier relevé (${vehicle.currentMileage} km)`,
        );
      }

      const mileageLog = await tx.mileageLog.create({
        data: { vehicleId: vehicle.id, recordedByUserId: userId, mileage: dto.mileage, recordedAt, tenantId },
      });

      await tx.vehicle.update({ where: { id: vehicle.id }, data: { currentMileage: dto.mileage } });

      const { workOrders, alerts } = await this.openWorkOrdersForDueSchedules(tx, tenantId, vehicle.id);
      const updatedVehicle = await this.syncVehicleStatus(tx, tenantId, vehicle.id);

      return { mileageLog, vehicle: updatedVehicle, triggeredWorkOrders: workOrders, alerts };
    });

    // Side effects only after the transaction has committed.
    await this.dispatchAlerts(result.alerts);
    return {
      mileageLog: result.mileageLog,
      vehicle: result.vehicle,
      triggeredWorkOrders: result.triggeredWorkOrders,
    };
  }

  async getMileageLogsByVehicle(tenantId: string, vehicleId: string) {
    return this.prisma.mileageLog.findMany({
      where: { vehicleId, tenantId },
      orderBy: { recordedAt: 'desc' },
      take: 200,
    });
  }

  // ---------------------------------------------------------------------------
  // Schedules
  // ---------------------------------------------------------------------------

  async createSchedule(tenantId: string, dto: CreateMaintenanceScheduleDto) {
    if (!dto.intervalKm && !dto.intervalMonths) {
      throw new BadRequestException('Indiquez un intervalle en km, en mois, ou les deux');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const vehicle = await this.findVehicleOrThrow(tx, tenantId, dto.vehicleId);

      const lastServiceMileage = dto.lastServiceMileage ?? vehicle.currentMileage;
      const lastServiceDate = dto.lastServiceDate ?? new Date();

      const intervals = { intervalKm: dto.intervalKm ?? null, intervalMonths: dto.intervalMonths ?? null };
      const schedule = await tx.maintenanceSchedule.create({
        data: {
          tenantId,
          vehicleId: vehicle.id,
          serviceName: dto.serviceName,
          ...intervals,
          lastServiceMileage,
          lastServiceDate,
          ...nextDueAfterService(intervals, lastServiceMileage, lastServiceDate),
        },
      });

      // A schedule entered with an old last-service date may already be due.
      const { alerts } = await this.openWorkOrdersForDueSchedules(tx, tenantId, vehicle.id);
      await this.syncVehicleStatus(tx, tenantId, vehicle.id);
      return { schedule, alerts };
    });

    await this.dispatchAlerts(result.alerts);
    return result.schedule;
  }

  async updateSchedule(tenantId: string, scheduleId: string, dto: UpdateMaintenanceScheduleDto) {
    const result = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.maintenanceSchedule.findFirst({ where: { id: scheduleId, tenantId } });
      if (!existing) {
        throw new NotFoundException('Entretien introuvable');
      }

      const intervalKm = dto.intervalKm !== undefined ? dto.intervalKm : existing.intervalKm;
      const intervalMonths = dto.intervalMonths !== undefined ? dto.intervalMonths : existing.intervalMonths;
      if (!intervalKm && !intervalMonths) {
        throw new BadRequestException('Indiquez un intervalle en km, en mois, ou les deux');
      }

      const lastServiceMileage = dto.lastServiceMileage ?? existing.lastServiceMileage ?? 0;
      const lastServiceDate = dto.lastServiceDate ?? existing.lastServiceDate ?? existing.createdAt;

      const schedule = await tx.maintenanceSchedule.update({
        where: { id: existing.id },
        data: {
          serviceName: dto.serviceName ?? existing.serviceName,
          intervalKm,
          intervalMonths,
          lastServiceMileage,
          lastServiceDate,
          ...nextDueAfterService({ intervalKm, intervalMonths }, lastServiceMileage, lastServiceDate),
        },
      });

      const { alerts } = await this.openWorkOrdersForDueSchedules(tx, tenantId, existing.vehicleId);
      await this.syncVehicleStatus(tx, tenantId, existing.vehicleId);
      return { schedule, alerts };
    });

    await this.dispatchAlerts(result.alerts);
    return result.schedule;
  }

  async deleteSchedule(tenantId: string, scheduleId: string) {
    const existing = await this.prisma.maintenanceSchedule.findFirst({ where: { id: scheduleId, tenantId } });
    if (!existing) {
      throw new NotFoundException('Entretien introuvable');
    }
    // Linked work orders are kept; their scheduleId is set to null by the FK.
    await this.prisma.maintenanceSchedule.delete({ where: { id: existing.id } });
    return { deleted: true };
  }

  async getSchedulesByVehicle(tenantId: string, vehicleId: string) {
    const vehicle = await this.findVehicleOrThrow(this.prisma, tenantId, vehicleId);
    const schedules = await this.prisma.maintenanceSchedule.findMany({
      where: { vehicleId, tenantId },
      orderBy: { createdAt: 'asc' },
    });
    return schedules
      .map((s) => ({ ...s, status: computeScheduleStatus(s, vehicle.currentMileage) }))
      .sort((a, b) => compareByUrgency(a.status, b.status));
  }

  /** Every schedule in the fleet with its live status, most urgent first. */
  async getUpcoming(tenantId: string) {
    const schedules = await this.prisma.maintenanceSchedule.findMany({
      where: { tenantId, vehicle: { status: { not: VehicleStatus.INACTIVE } } },
      include: {
        vehicle: { select: { id: true, plateNumber: true, make: true, model: true, currentMileage: true } },
        workOrders: { where: { status: { in: OPEN_STATUSES } }, select: { id: true, status: true }, take: 1 },
      },
    });

    return schedules
      .map(({ workOrders, ...s }) => ({
        ...s,
        openWorkOrder: workOrders[0] ?? null,
        status: computeScheduleStatus(s, s.vehicle.currentMileage),
      }))
      .sort((a, b) => compareByUrgency(a.status, b.status));
  }

  // ---------------------------------------------------------------------------
  // Work orders
  // ---------------------------------------------------------------------------

  async getWorkOrders(tenantId: string, status?: WorkOrderStatus, vehicleId?: string) {
    return this.prisma.workOrder.findMany({
      where: { tenantId, ...(status ? { status } : {}), ...(vehicleId ? { vehicleId } : {}) },
      include: WORK_ORDER_INCLUDE,
      orderBy: [{ createdAt: 'desc' }],
      take: 500,
    });
  }

  async createWorkOrder(tenantId: string, dto: CreateWorkOrderDto) {
    return this.prisma.$transaction(async (tx) => {
      const vehicle = await this.findVehicleOrThrow(tx, tenantId, dto.vehicleId);

      if (dto.scheduleId) {
        const schedule = await tx.maintenanceSchedule.findFirst({
          where: { id: dto.scheduleId, tenantId, vehicleId: vehicle.id },
        });
        if (!schedule) {
          throw new BadRequestException("Cet entretien n'appartient pas à ce véhicule");
        }
      }

      const workOrder = await tx.workOrder.create({
        data: {
          tenantId,
          vehicleId: vehicle.id,
          scheduleId: dto.scheduleId ?? null,
          title: dto.title,
          description: dto.description?.trim() || null,
          cost: dto.cost ?? 0,
          status: WorkOrderStatus.PENDING,
        },
        include: WORK_ORDER_INCLUDE,
      });

      await this.syncVehicleStatus(tx, tenantId, vehicle.id);
      return workOrder;
    });
  }

  async updateWorkOrder(tenantId: string, workOrderId: string, dto: UpdateWorkOrderDto) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.workOrder.findFirst({
        where: { id: workOrderId, tenantId },
        include: { vehicle: true },
      });
      if (!existing) {
        throw new NotFoundException('Intervention introuvable');
      }

      const wasCompleted = existing.status === WorkOrderStatus.COMPLETED;
      const isCompleting = dto.status === WorkOrderStatus.COMPLETED && !wasCompleted;
      const isReopening = dto.status !== undefined && dto.status !== WorkOrderStatus.COMPLETED && wasCompleted;

      let performedAt: Date | null | undefined = dto.performedAt;
      if (isCompleting) performedAt = dto.performedAt ?? new Date();
      if (isReopening) performedAt = null;

      const updated = await tx.workOrder.update({
        where: { id: existing.id },
        data: {
          title: dto.title,
          description: dto.description !== undefined ? dto.description.trim() || null : undefined,
          status: dto.status,
          cost: dto.cost,
          performedAt,
        },
        include: WORK_ORDER_INCLUDE,
      });

      // Completing a scheduled job restarts that schedule from today's mileage.
      if (isCompleting && existing.scheduleId) {
        const schedule = await tx.maintenanceSchedule.findUnique({ where: { id: existing.scheduleId } });
        if (schedule) {
          const serviceDate = performedAt ?? new Date();
          const mileage = existing.vehicle.currentMileage;
          await tx.maintenanceSchedule.update({
            where: { id: schedule.id },
            data: {
              lastServiceMileage: mileage,
              lastServiceDate: serviceDate,
              ...nextDueAfterService(schedule, mileage, serviceDate),
            },
          });
        }
      }

      await this.syncVehicleStatus(tx, tenantId, existing.vehicleId);
      return updated;
    });
  }

  async deleteWorkOrder(tenantId: string, workOrderId: string) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.workOrder.findFirst({ where: { id: workOrderId, tenantId } });
      if (!existing) {
        throw new NotFoundException('Intervention introuvable');
      }
      await tx.workOrder.delete({ where: { id: existing.id } });
      await this.syncVehicleStatus(tx, tenantId, existing.vehicleId);
      return { deleted: true };
    });
  }

  async exportWorkOrdersCsv(tenantId: string): Promise<string> {
    const orders = await this.prisma.workOrder.findMany({
      where: { tenantId },
      include: { vehicle: { select: { plateNumber: true, make: true, model: true } } },
      orderBy: { createdAt: 'desc' },
    });

    const headers = ['Vehicule', 'Intervention', 'Description', 'Statut', 'Cout_MAD', 'Realisee_le', 'Creee_le'];
    const rows = orders.map((o) => [
      `${o.vehicle.plateNumber} (${o.vehicle.make} ${o.vehicle.model})`,
      o.title,
      o.description ?? '',
      o.status,
      Number(o.cost).toFixed(2),
      o.performedAt ? o.performedAt.toISOString() : '',
      o.createdAt.toISOString(),
    ]);

    return toCsv([headers, ...rows]);
  }

  /** Opens work orders for any newly due schedule on one vehicle (used after odometer changes elsewhere). */
  async checkVehicleDue(tenantId: string, vehicleId: string) {
    const { workOrders, alerts } = await this.prisma.$transaction(async (tx) => {
      const res = await this.openWorkOrdersForDueSchedules(tx, tenantId, vehicleId);
      await this.syncVehicleStatus(tx, tenantId, vehicleId);
      return res;
    });
    await this.dispatchAlerts(alerts);
    return workOrders;
  }

  // ---------------------------------------------------------------------------
  // Background scan
  // ---------------------------------------------------------------------------

  /**
   * Daily job: opens work orders for schedules that became due by date (or by
   * mileage changed outside the mileage endpoint). Only schedules without an
   * open work order are loaded.
   */
  async scanDueMaintenanceSchedules(): Promise<{ processed: number; workOrdersCreated: number }> {
    const now = new Date();
    const candidates = await this.prisma.maintenanceSchedule.findMany({
      where: {
        vehicle: { status: { not: VehicleStatus.INACTIVE } },
        workOrders: { none: { status: { in: OPEN_STATUSES } } },
        OR: [{ nextDueDate: { lte: now } }, { nextDueMileage: { not: null } }],
      },
      select: {
        tenantId: true,
        vehicleId: true,
        nextDueMileage: true,
        nextDueDate: true,
        vehicle: { select: { currentMileage: true } },
      },
    });

    const vehicles = new Map<string, string>();
    for (const s of candidates) {
      const due =
        (s.nextDueDate !== null && s.nextDueDate <= now) ||
        (s.nextDueMileage !== null && s.vehicle.currentMileage >= s.nextDueMileage);
      if (due) vehicles.set(s.vehicleId, s.tenantId);
    }

    let created = 0;
    for (const [vehicleId, tenantId] of vehicles) {
      const { workOrders, alerts } = await this.prisma.$transaction(async (tx) => {
        const res = await this.openWorkOrdersForDueSchedules(tx, tenantId, vehicleId);
        await this.syncVehicleStatus(tx, tenantId, vehicleId);
        return res;
      });
      created += workOrders.length;
      await this.dispatchAlerts(alerts);
    }

    this.logger.log(`Maintenance scan: ${candidates.length} candidates, ${created} work orders created`);
    return { processed: candidates.length, workOrdersCreated: created };
  }

  // ---------------------------------------------------------------------------
  // Internals
  // ---------------------------------------------------------------------------

  private async findVehicleOrThrow(db: Tx | PrismaService, tenantId: string, vehicleId: string) {
    const vehicle = await db.vehicle.findFirst({ where: { id: vehicleId, tenantId } });
    if (!vehicle) {
      throw new NotFoundException('Véhicule introuvable');
    }
    return vehicle;
  }

  /** Creates one PENDING work order per overdue schedule that has no open one. */
  private async openWorkOrdersForDueSchedules(tx: Tx, tenantId: string, vehicleId: string) {
    const alerts: MaintenanceAlertPayload[] = [];
    const workOrders: Prisma.WorkOrderGetPayload<object>[] = [];

    const vehicle = await tx.vehicle.findUniqueOrThrow({ where: { id: vehicleId } });
    if (vehicle.status === VehicleStatus.INACTIVE) {
      return { workOrders, alerts };
    }

    const schedules = await tx.maintenanceSchedule.findMany({
      where: { tenantId, vehicleId, workOrders: { none: { status: { in: OPEN_STATUSES } } } },
    });

    const now = new Date();
    for (const schedule of schedules) {
      const status = computeScheduleStatus(schedule, vehicle.currentMileage, now);
      if (status.state !== 'OVERDUE') continue;

      const byMileage = status.remainingKm !== null && status.remainingKm <= 0;
      const workOrder = await tx.workOrder.create({
        data: {
          tenantId,
          vehicleId,
          scheduleId: schedule.id,
          title: schedule.serviceName,
          description: byMileage
            ? `Échéance atteinte à ${vehicle.currentMileage} km (prévue à ${schedule.nextDueMileage} km).`
            : `Échéance calendaire dépassée (prévue le ${schedule.nextDueDate?.toISOString().slice(0, 10)}).`,
          status: WorkOrderStatus.PENDING,
          cost: 0,
        },
      });
      workOrders.push(workOrder);
      alerts.push({
        tenantId,
        vehicleId,
        plateNumber: vehicle.plateNumber,
        serviceName: schedule.serviceName,
        triggerReason: byMileage ? 'MILEAGE_EXCEEDED' : 'DATE_OVERDUE',
        currentMileage: vehicle.currentMileage,
        dueMileage: schedule.nextDueMileage,
        dueDate: schedule.nextDueDate,
        workOrderId: workOrder.id,
      });
    }

    return { workOrders, alerts };
  }

  private syncVehicleStatus(tx: Tx, tenantId: string, vehicleId: string) {
    return syncVehicleStatus(tx, tenantId, vehicleId);
  }

  private async dispatchAlerts(alerts: MaintenanceAlertPayload[]) {
    for (const alert of alerts) {
      try {
        await this.notificationsService.sendMaintenanceAlert(alert);
      } catch (error) {
        this.logger.error(`Failed to send maintenance alert for ${alert.workOrderId}`, error as Error);
      }
    }
  }
}
