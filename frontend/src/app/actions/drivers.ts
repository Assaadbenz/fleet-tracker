'use server';

import { api } from '@/lib/api';
import { runAction, str, type ActionState } from '@/lib/action';

function driverBody(fd: FormData) {
  // Empty fields are sent as null so they can be cleared when editing.
  return {
    name: str(fd, 'name'),
    phone: str(fd, 'phone') ?? null,
    licenseNumber: str(fd, 'licenseNumber') ?? null,
    licenseExpiry: str(fd, 'licenseExpiry') ?? null,
    vehicleId: str(fd, 'vehicleId') ?? null,
    notes: str(fd, 'notes') ?? null,
  };
}

export async function createDriver(_: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(() => api.post('/drivers', driverBody(fd)), 'Chauffeur ajouté');
}

export async function updateDriver(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(() => api.patch(`/drivers/${id}`, driverBody(fd)), 'Chauffeur enregistré');
}

export async function deleteDriver(id: string): Promise<ActionState> {
  return runAction(() => api.delete(`/drivers/${id}`), 'Chauffeur supprimé');
}
