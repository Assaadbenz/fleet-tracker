import { addMonths, compareByUrgency, computeScheduleStatus, nextDueAfterService } from './maintenance-status';

const NOW = new Date('2026-06-15T12:00:00Z');
const days = (n: number) => new Date(NOW.getTime() + n * 24 * 60 * 60 * 1000);

describe('addMonths', () => {
  it('adds months normally', () => {
    expect(addMonths(new Date(2026, 0, 15), 1)).toEqual(new Date(2026, 1, 15));
  });

  it('clamps to the last day of a shorter month', () => {
    expect(addMonths(new Date(2026, 0, 31), 1)).toEqual(new Date(2026, 1, 28));
    expect(addMonths(new Date(2028, 0, 31), 1)).toEqual(new Date(2028, 1, 29));
  });

  it('crosses year boundaries', () => {
    expect(addMonths(new Date(2026, 10, 30), 3)).toEqual(new Date(2027, 1, 28));
  });
});

describe('nextDueAfterService', () => {
  it('sets both thresholds when both intervals exist', () => {
    const r = nextDueAfterService({ intervalKm: 10_000, intervalMonths: 6 }, 50_000, new Date(2026, 0, 10));
    expect(r.nextDueMileage).toBe(60_000);
    expect(r.nextDueDate).toEqual(new Date(2026, 6, 10));
  });

  it('leaves a threshold null when its interval is missing', () => {
    expect(nextDueAfterService({ intervalKm: null, intervalMonths: 6 }, 1, NOW).nextDueMileage).toBeNull();
    expect(nextDueAfterService({ intervalKm: 5000, intervalMonths: null }, 1, NOW).nextDueDate).toBeNull();
  });
});

describe('computeScheduleStatus', () => {
  const base = { intervalKm: 10_000, intervalMonths: 6, nextDueMileage: 60_000, nextDueDate: days(90) };

  it('is OK when far from both thresholds', () => {
    expect(computeScheduleStatus(base, 50_000, NOW)).toEqual({ state: 'OK', remainingKm: 10_000, daysLeft: 90 });
  });

  it('is DUE_SOON within 1000 km', () => {
    expect(computeScheduleStatus(base, 59_000, NOW).state).toBe('DUE_SOON');
  });

  it('is DUE_SOON within 14 days', () => {
    expect(computeScheduleStatus({ ...base, nextDueDate: days(14) }, 50_000, NOW).state).toBe('DUE_SOON');
    expect(computeScheduleStatus({ ...base, nextDueDate: days(15) }, 50_000, NOW).state).toBe('OK');
  });

  it('is OVERDUE exactly at the mileage threshold', () => {
    expect(computeScheduleStatus(base, 60_000, NOW)).toMatchObject({ state: 'OVERDUE', remainingKm: 0 });
  });

  it('is OVERDUE once the date has passed even with km left', () => {
    expect(computeScheduleStatus({ ...base, nextDueDate: days(-1) }, 50_000, NOW).state).toBe('OVERDUE');
  });

  it('handles km-only and date-only schedules', () => {
    expect(computeScheduleStatus({ ...base, nextDueDate: null }, 61_000, NOW)).toEqual({
      state: 'OVERDUE',
      remainingKm: -1000,
      daysLeft: null,
    });
    expect(computeScheduleStatus({ ...base, nextDueMileage: null }, 999_999, NOW).state).toBe('OK');
  });
});

describe('compareByUrgency', () => {
  it('orders OVERDUE, then DUE_SOON, then OK, closest first within a state', () => {
    const list = [
      { state: 'OK' as const, remainingKm: 9000, daysLeft: null },
      { state: 'OVERDUE' as const, remainingKm: -10, daysLeft: null },
      { state: 'DUE_SOON' as const, remainingKm: 800, daysLeft: null },
      { state: 'DUE_SOON' as const, remainingKm: 200, daysLeft: null },
    ];
    const sorted = [...list].sort(compareByUrgency).map((s) => `${s.state}:${s.remainingKm}`);
    expect(sorted).toEqual(['OVERDUE:-10', 'DUE_SOON:200', 'DUE_SOON:800', 'OK:9000']);
  });
});
