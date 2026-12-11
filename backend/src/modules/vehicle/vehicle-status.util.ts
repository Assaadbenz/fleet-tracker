import { Prisma, VehicleStatus, WorkOrderStatus } from '@prisma/client';

export const OPEN_WORK_ORDER_STATUSES: WorkOrderStatus[] = [WorkOrderStatus.PENDING, WorkOrderStatus.IN_PROGRESS];

/**
 * Single source of truth for a vehicle's status: MAINTENANCE while any work
 * order is open, otherwise ACTIVE. INACTIVE is set by hand and left alone.
 */
export async function syncVehicleStatus(tx: Prisma.TransactionClient, tenantId: string, vehicleId: string) {
  const vehicle = await tx.vehicle.findUniqueOrThrow({ where: { id: vehicleId } });
  if (vehicle.status === VehicleStatus.INACTIVE) return vehicle;

  const open = await tx.workOrder.count({
    where: { tenantId, vehicleId, status: { in: OPEN_WORK_ORDER_STATUSES } },
  });
  const status = open > 0 ? VehicleStatus.MAINTENANCE : VehicleStatus.ACTIVE;
  if (status === vehicle.status) return vehicle;
  return tx.vehicle.update({ where: { id: vehicleId }, data: { status } });
}
