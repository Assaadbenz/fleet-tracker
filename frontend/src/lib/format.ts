// Formatting for a Moroccan, French-speaking user.

// Numbers use French grouping with a space (89 540,40), as on Moroccan invoices;
// fr-MA would print 89.540,40.
const LOCALE = 'fr-FR';

const int = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
const dec1 = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const money = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const moneyShort = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
const date = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });
const monthShort = new Intl.DateTimeFormat(LOCALE, { month: 'short' });
const monthLong = new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric' });

export const fmtKm = (n: number) => `${int.format(n)} km`;
export const fmtInt = (n: number) => int.format(n);
export const fmtMad = (n: number | string) => `${money.format(Number(n))} DH`;
export const fmtMadShort = (n: number | string) => `${moneyShort.format(Number(n))} DH`;
const compact = new Intl.NumberFormat(LOCALE, { notation: 'compact', maximumFractionDigits: 1 });
/** Axis labels: 120 k */
export const fmtCompact = (n: number) => compact.format(n);
export const fmtL100 = (n: number | null) => (n === null ? '—' : `${dec1.format(n)} L/100 km`);
export const fmtLiters = (n: number | string) => `${dec1.format(Number(n))} L`;
export const fmtDate = (iso: string | null | undefined) => (iso ? date.format(new Date(iso)) : '—');

/** "2026-03" → "mars" */
export const fmtMonthShort = (ym: string) => monthShort.format(new Date(`${ym}-15T00:00:00Z`)).replace('.', '');
export const fmtMonthLong = (ym: string) => monthLong.format(new Date(`${ym}-15T00:00:00Z`));

/** yyyy-mm-dd for <input type="date">, in local time. */
export function toDateInput(iso: string | Date | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Human description of how far away a service is. */
export function describeDue(status: { remainingKm: number | null; daysLeft: number | null; state: string }): string {
  const parts: string[] = [];
  if (status.remainingKm !== null) {
    parts.push(
      status.remainingKm <= 0 ? `dépassé de ${fmtKm(-status.remainingKm)}` : `dans ${fmtKm(status.remainingKm)}`,
    );
  }
  if (status.daysLeft !== null) {
    const d = status.daysLeft;
    if (d < 0) parts.push(`en retard de ${-d} j`);
    else if (d === 0) parts.push(`aujourd’hui`);
    else if (d < 60) parts.push(`dans ${d} j`);
    else parts.push(`dans ${Math.round(d / 30)} mois`);
  }
  return parts.join(' ou ');
}
