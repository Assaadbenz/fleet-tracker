/**
 * Pure helpers for maintenance due-date maths. Kept free of Prisma so they
 * can be unit tested and shared by the API and the background scan.
 */

export type ScheduleState = 'OK' | 'DUE_SOON' | 'OVERDUE';

/** A service is "due soon" when it is this close, in km or days. */
export const DUE_SOON_KM = 1000;
export const DUE_SOON_DAYS = 14;

const DAY_MS = 24 * 60 * 60 * 1000;

export interface ScheduleLike {
  intervalKm: number | null;
  intervalMonths: number | null;
  nextDueMileage: number | null;
  nextDueDate: Date | null;
}

export interface ScheduleStatus {
  state: ScheduleState;
  /** km left before the service is due; negative when overdue. */
  remainingKm: number | null;
  /** whole days left before the service is due; negative when overdue. */
  daysLeft: number | null;
}

/** Adds calendar months without overflowing into the next month (Jan 31 + 1 → Feb 28/29). */
export function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  const day = result.getDate();
  result.setDate(1);
  result.setMonth(result.getMonth() + months);
  const lastDayOfMonth = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(day, lastDayOfMonth));
  return result;
}

/** Next due thresholds after a service done at `mileage` on `date`. */
export function nextDueAfterService(
  schedule: Pick<ScheduleLike, 'intervalKm' | 'intervalMonths'>,
  mileage: number,
  date: Date,
): { nextDueMileage: number | null; nextDueDate: Date | null } {
  return {
    nextDueMileage: schedule.intervalKm ? mileage + schedule.intervalKm : null,
    nextDueDate: schedule.intervalMonths ? addMonths(date, schedule.intervalMonths) : null,
  };
}

export function computeScheduleStatus(
  schedule: ScheduleLike,
  currentMileage: number,
  now: Date = new Date(),
): ScheduleStatus {
  const remainingKm = schedule.nextDueMileage !== null ? schedule.nextDueMileage - currentMileage : null;
  const daysLeft =
    schedule.nextDueDate !== null ? Math.floor((schedule.nextDueDate.getTime() - now.getTime()) / DAY_MS) : null;

  const overdue =
    (remainingKm !== null && remainingKm <= 0) ||
    (schedule.nextDueDate !== null && schedule.nextDueDate.getTime() <= now.getTime());

  const soon = (remainingKm !== null && remainingKm <= DUE_SOON_KM) || (daysLeft !== null && daysLeft <= DUE_SOON_DAYS);

  return {
    state: overdue ? 'OVERDUE' : soon ? 'DUE_SOON' : 'OK',
    remainingKm,
    daysLeft,
  };
}

const STATE_RANK: Record<ScheduleState, number> = { OVERDUE: 0, DUE_SOON: 1, OK: 2 };

/** Sort comparator: most urgent first. */
export function compareByUrgency(a: ScheduleStatus, b: ScheduleStatus): number {
  if (STATE_RANK[a.state] !== STATE_RANK[b.state]) {
    return STATE_RANK[a.state] - STATE_RANK[b.state];
  }
  // Within a state, compare on a common scale: ~ 1 day ≈ 300 km of driving.
  const score = (s: ScheduleStatus) => Math.min(s.remainingKm ?? Infinity, (s.daysLeft ?? Infinity) * 300);
  return score(a) - score(b);
}
