import { computeFuelEconomy } from './fuel-math';

const fill = (odometer: number, liters: number, fullTank = true, totalCost = liters * 12) => ({
  odometer,
  liters,
  totalCost,
  fullTank,
});

describe('computeFuelEconomy', () => {
  it('returns null consumption with fewer than two full fills', () => {
    expect(computeFuelEconomy([]).litersPer100Km).toBeNull();
    expect(computeFuelEconomy([fill(1000, 300)]).litersPer100Km).toBeNull();
  });

  it('ignores the first fill litres (tank level before it is unknown)', () => {
    // 300 L burned over 1000 km = 30 L/100km
    const r = computeFuelEconomy([fill(10_000, 400), fill(11_000, 300)]);
    expect(r.litersPer100Km).toBe(30);
    expect(r.measuredKm).toBe(1000);
  });

  it('adds partial fills into the next full-to-full interval', () => {
    const r = computeFuelEconomy([fill(0, 500), fill(500, 100, false), fill(1000, 250)]);
    expect(r.litersPer100Km).toBe(35); // (100 + 250) / 1000 km
  });

  it('is order independent (sorts by odometer)', () => {
    const r = computeFuelEconomy([fill(2000, 330), fill(0, 500), fill(1000, 310)]);
    expect(r.litersPer100Km).toBe(32);
  });

  it('starts measuring at the first full fill', () => {
    const r = computeFuelEconomy([fill(0, 50, false), fill(100, 400), fill(1100, 320)]);
    expect(r.litersPer100Km).toBe(32);
  });

  it('computes totals and average price', () => {
    const r = computeFuelEconomy([fill(0, 100, true, 1200), fill(500, 50, true, 650)]);
    expect(r.totalLiters).toBe(150);
    expect(r.totalCost).toBe(1850);
    expect(r.avgPricePerLiter).toBe(12.33);
  });
});
