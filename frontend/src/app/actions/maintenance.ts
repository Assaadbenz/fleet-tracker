'use server';

import { api } from '@/lib/api';
import { compact, num, runAction, str, type ActionState } from '@/lib/action';

export async function createSchedule(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(
    () =>
      api.post(
        '/maintenance/schedules',
        compact({
          vehicleId: str(fd, 'vehicleId'),
          serviceName: str(fd, 'serviceName'),
          intervalKm: num(fd, 'intervalKm'),
          intervalMonths: num(fd, 'intervalMonths'),
          lastServiceMileage: num(fd, 'lastServiceMileage'),
          lastServiceDate: str(fd, 'lastServiceDate'),
        }),
      ),
    'Entretien programmé',
  );
}

export async function updateSchedule(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(
    () =>
      api.patch(
        `/maintenance/schedules/${id}`,
        compact({
          serviceName: str(fd, 'serviceName'),
          // An emptied interval field means "remove this interval".
          intervalKm: num(fd, 'intervalKm') ?? null,
          intervalMonths: num(fd, 'intervalMonths') ?? null,
          lastServiceMileage: num(fd, 'lastServiceMileage'),
          lastServiceDate: str(fd, 'lastServiceDate'),
        }),
      ),
    'Entretien mis à jour',
  );
}

export async function deleteSchedule(id: string): Promise<ActionState> {
  return runAction(() => api.delete(`/maintenance/schedules/${id}`), 'Entretien supprimé');
}

export async function createWorkOrder(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(
    () =>
      api.post(
        '/maintenance/work-orders',
        compact({
          vehicleId: str(fd, 'vehicleId'),
          scheduleId: str(fd, 'scheduleId'),
          title: str(fd, 'title'),
          description: str(fd, 'description'),
          cost: num(fd, 'cost'),
        }),
      ),
    'Intervention ajoutée',
  );
}

export async function updateWorkOrder(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(
    () =>
      api.patch(
        `/maintenance/work-orders/${id}`,
        compact({
          title: str(fd, 'title'),
          description: fd.has('description') ? String(fd.get('description') ?? '') : undefined,
          status: str(fd, 'status'),
          cost: num(fd, 'cost'),
          performedAt: str(fd, 'performedAt'),
        }),
      ),
    'Intervention enregistrée',
  );
}

export async function setWorkOrderStatus(id: string, status: string): Promise<ActionState> {
  const messages: Record<string, string> = {
    IN_PROGRESS: 'Intervention commencée',
    COMPLETED: 'Intervention terminée',
    PENDING: 'Intervention remise à faire',
  };
  return runAction(() => api.patch(`/maintenance/work-orders/${id}`, { status }), messages[status]);
}

export async function deleteWorkOrder(id: string): Promise<ActionState> {
  return runAction(() => api.delete(`/maintenance/work-orders/${id}`), 'Intervention supprimée');
}
