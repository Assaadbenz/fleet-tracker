'use server';

import { redirect } from 'next/navigation';
import { api } from '@/lib/api';
import { compact, num, runAction, str, type ActionState } from '@/lib/action';

export async function createVehicle(_: ActionState, fd: FormData): Promise<ActionState> {
  let id: string | undefined;
  const result = await runAction(async () => {
    const v = await api.post<{ id: string }>('/vehicles', {
      plateNumber: str(fd, 'plateNumber'),
      vin: str(fd, 'vin'),
      make: str(fd, 'make'),
      model: str(fd, 'model'),
      year: num(fd, 'year'),
      currentMileage: num(fd, 'currentMileage') ?? 0,
    });
    id = v.id;
  });
  if (result?.ok && id) redirect(`/vehicles/${id}`);
  return result;
}

export async function updateVehicle(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(
    () =>
      api.patch(
        `/vehicles/${id}`,
        compact({
          plateNumber: str(fd, 'plateNumber'),
          vin: str(fd, 'vin'),
          make: str(fd, 'make'),
          model: str(fd, 'model'),
          year: num(fd, 'year'),
          status: str(fd, 'status'),
        }),
      ),
    'Véhicule enregistré',
  );
}

export async function setVehicleActive(id: string, active: boolean): Promise<ActionState> {
  return runAction(
    () => api.patch(`/vehicles/${id}`, { status: active ? 'ACTIVE' : 'INACTIVE' }),
    active ? 'Véhicule remis en service' : 'Véhicule mis hors service',
  );
}

export async function deleteVehicle(id: string): Promise<ActionState> {
  const result = await runAction(() => api.delete(`/vehicles/${id}`));
  if (result?.ok) redirect('/vehicles');
  return result;
}

export async function logMileage(_: ActionState, fd: FormData): Promise<ActionState> {
  let triggered = 0;
  const result = await runAction(async () => {
    const res = await api.post<{ triggeredWorkOrders: unknown[] }>('/maintenance/mileage', {
      vehicleId: str(fd, 'vehicleId'),
      mileage: num(fd, 'mileage'),
    });
    triggered = res.triggeredWorkOrders.length;
  });
  if (result?.ok) {
    result.message =
      triggered > 0
        ? `Compteur enregistré. ${triggered} entretien${triggered > 1 ? 's' : ''} à faire ajouté${triggered > 1 ? 's' : ''} aux interventions.`
        : 'Compteur enregistré';
  }
  return result;
}
