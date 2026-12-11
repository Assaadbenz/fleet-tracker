import type { Schedule } from '@/lib/types';

/** How much of the service interval has been used, 0–1+, taking whichever of km or time is further along. */
export function intervalUsed(s: Schedule, currentMileage: number): number {
  const parts: number[] = [];
  if (s.intervalKm && s.lastServiceMileage !== null) {
    parts.push((currentMileage - s.lastServiceMileage) / s.intervalKm);
  }
  if (s.lastServiceDate && s.nextDueDate) {
    const start = new Date(s.lastServiceDate).getTime();
    const end = new Date(s.nextDueDate).getTime();
    if (end > start) parts.push((Date.now() - start) / (end - start));
  }
  return parts.length ? Math.max(0, ...parts) : 0;
}

/** Thin gauge: ink while OK, yellow when due soon, red when overdue. */
export function ServiceMeter({ schedule, currentMileage }: { schedule: Schedule; currentMileage: number }) {
  const used = intervalUsed(schedule, currentMileage);
  const pct = Math.min(100, Math.round(used * 100));
  const tone =
    schedule.status.state === 'OVERDUE' ? 'bg-over' : schedule.status.state === 'DUE_SOON' ? 'bg-signal' : 'bg-ink';
  return (
    <div
      className="h-1.5 w-full overflow-hidden rounded-full bg-line-soft"
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      aria-label={`Intervalle utilisé à ${pct} %`}
    >
      <div className={`h-full rounded-full ${tone}`} style={{ width: `${Math.max(pct, 2)}%` }} />
    </div>
  );
}
