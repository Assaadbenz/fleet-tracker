/**
 * Fuel consumption using the full-tank method: between two full fills, the
 * litres added (the closing fill plus any partial fills in between) were
 * burned over the km driven between them.
 */

export interface FuelEntry {
  odometer: number;
  liters: number;
  totalCost: number;
  fullTank: boolean;
}

export interface FuelEconomy {
  /** Litres per 100 km, or null until two full fills exist. */
  litersPer100Km: number | null;
  /** km covered by the measured intervals. */
  measuredKm: number;
  totalLiters: number;
  totalCost: number;
  avgPricePerLiter: number | null;
}

const round = (n: number, digits = 2) => Math.round(n * 10 ** digits) / 10 ** digits;

export function computeFuelEconomy(entries: FuelEntry[]): FuelEconomy {
  const sorted = [...entries].sort((a, b) => a.odometer - b.odometer);

  const totalLiters = sorted.reduce((s, e) => s + e.liters, 0);
  const totalCost = sorted.reduce((s, e) => s + e.totalCost, 0);

  let measuredKm = 0;
  let measuredLiters = 0;
  let lastFullOdometer: number | null = null;
  let litersSinceFull = 0;

  for (const e of sorted) {
    if (lastFullOdometer === null) {
      if (e.fullTank) lastFullOdometer = e.odometer;
      continue;
    }
    litersSinceFull += e.liters;
    if (e.fullTank) {
      const km = e.odometer - lastFullOdometer;
      if (km > 0) {
        measuredKm += km;
        measuredLiters += litersSinceFull;
      }
      lastFullOdometer = e.odometer;
      litersSinceFull = 0;
    }
  }

  return {
    litersPer100Km: measuredKm > 0 ? round((measuredLiters / measuredKm) * 100, 1) : null,
    measuredKm,
    totalLiters: round(totalLiters),
    totalCost: round(totalCost),
    avgPricePerLiter: totalLiters > 0 ? round(totalCost / totalLiters) : null,
  };
}
