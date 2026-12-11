'use server';

import { api } from '@/lib/api';
import { bool, compact, num, runAction, str, type ActionState } from '@/lib/action';

export async function createFuelLog(_: ActionState, fd: FormData): Promise<ActionState> {
  const date = str(fd, 'recordedAt');
  const today = new Date().toISOString().slice(0, 10);
  return runAction(
    () =>
      api.post(
        '/fuel',
        compact({
          vehicleId: str(fd, 'vehicleId'),
          liters: num(fd, 'liters'),
          totalCost: num(fd, 'totalCost'),
          odometer: num(fd, 'odometer'),
          fullTank: bool(fd, 'fullTank'),
          fuelType: str(fd, 'fuelType'),
          stationName: str(fd, 'stationName'),
          // Only send a date for an older receipt; today's fill uses "now".
          recordedAt: date && date !== today ? date : undefined,
        }),
      ),
    'Plein enregistré',
  );
}

export async function deleteFuelLog(id: string): Promise<ActionState> {
  return runAction(() => api.delete(`/fuel/${id}`), 'Plein supprimé');
}
