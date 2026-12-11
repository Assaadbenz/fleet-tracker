'use client';

import { useEffect, useRef, useState } from 'react';
import { fmtCompact, fmtMad, fmtMadShort, fmtMonthLong, fmtMonthShort } from '@/lib/format';
import type { MonthlyCost } from '@/lib/types';

/*
 * Monthly spend, stacked: fuel (bottom) + maintenance (top).
 * Series colours validated with the dataviz palette checker against the
 * white card surface (#257de0 / #00a888: all checks pass; tritan ΔE 6.6 sits
 * in the floor band, so identity is also carried by the legend, a 2px gap
 * between segments, and the table view).
 */

const H = 240;
const PAD = { top: 12, right: 8, bottom: 28, left: 44 };
const GAP = 2;

function niceMax(v: number) {
  if (v <= 0) return 1000;
  const pow = 10 ** Math.floor(Math.log10(v));
  const n = v / pow;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * pow;
}

/** Bar path with 4px rounded top corners, square at the bottom. */
function topRounded(x: number, y: number, w: number, h: number, r = 4) {
  const rr = Math.min(r, h, w / 2);
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
}

export function CostChart({ data }: { data: MonthlyCost[] }) {
  const [active, setActive] = useState<number | null>(null);
  // Lay the chart out at its real width so text stays 12px on phones.
  const wrap = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(720);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setW(Math.max(280, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const totals = data.map((d) => d.fuel + d.maintenance);
  const max = niceMax(Math.max(...totals));
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const slot = plotW / data.length;
  const barW = Math.min(28, slot * 0.56);
  const y = (v: number) => (v / max) * plotH;
  const ticks = [0, max / 2, max];
  const hasData = totals.some((t) => t > 0);
  const current = active ?? data.length - 1;
  // On narrow screens, label every other month (always keeping the latest).
  const labelEvery = slot < 34 ? 2 : 1;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-4 pt-4 sm:px-5">
        <p className="text-[15px] text-steel">
          <span className="inline-block font-medium text-ink first-letter:uppercase">
            {fmtMonthLong(data[current].month)}
          </span>{' '}
          {fmtMad(totals[current])}
        </p>
        <ul className="flex gap-4 text-sm text-steel" aria-label="Légende">
          <li className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-series-fuel" aria-hidden /> Carburant{' '}
            <span className="text-ink">{fmtMadShort(data[current].fuel)}</span>
          </li>
          <li className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-series-maint" aria-hidden /> Entretien{' '}
            <span className="text-ink">{fmtMadShort(data[current].maintenance)}</span>
          </li>
        </ul>
      </div>

      <div ref={wrap} className="px-2 sm:px-3">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          width={W}
          height={H}
          className="block h-auto max-w-full"
          role="img"
          aria-label="Dépenses mensuelles en dirhams sur 12 mois, carburant et entretien. Détail dans le tableau ci-dessous."
          onPointerLeave={(e) => e.pointerType === 'mouse' && setActive(null)}
        >
          {/* recessive grid + y labels */}
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={PAD.top + plotH - y(t)}
                y2={PAD.top + plotH - y(t)}
                stroke="var(--color-line-soft)"
                strokeWidth={1}
              />
              <text
                x={PAD.left - 8}
                y={PAD.top + plotH - y(t)}
                dy="0.32em"
                textAnchor="end"
                className="fill-mute text-[12px]"
              >
                {t === 0 ? '0' : fmtCompact(t)}
              </text>
            </g>
          ))}

          {data.map((d, i) => {
            const cx = PAD.left + slot * i + slot / 2;
            const x = cx - barW / 2;
            const base = PAD.top + plotH;
            const fuelH = y(d.fuel);
            const maintH = y(d.maintenance);
            const dim = active !== null && active !== i;
            return (
              <g
                key={d.month}
                opacity={dim ? 0.45 : 1}
                // Mouse hover highlights; a tap toggles; keyboard focus highlights.
                // Touch never sets hover state, so nothing stays stuck after a scroll.
                onPointerEnter={(e) => e.pointerType === 'mouse' && setActive(i)}
                onClick={() => setActive((a) => (a === i ? null : i))}
                onFocus={(e) => e.currentTarget.matches(':focus-visible') && setActive(i)}
                onBlur={() => setActive(null)}
                tabIndex={0}
                aria-label={`${fmtMonthLong(d.month)} : carburant ${fmtMad(d.fuel)}, entretien ${fmtMad(d.maintenance)}`}
                className="outline-none"
              >
                {/* hit target: the whole column */}
                <rect x={PAD.left + slot * i} y={PAD.top} width={slot} height={plotH} fill="transparent" />
                {d.fuel > 0 && (
                  <path
                    d={
                      maintH > 0
                        ? `M${x},${base}V${base - fuelH}H${x + barW}V${base}Z`
                        : topRounded(x, base - fuelH, barW, fuelH)
                    }
                    fill="var(--color-series-fuel)"
                  />
                )}
                {d.maintenance > 0 && (
                  <path
                    d={topRounded(x, base - fuelH - maintH - (d.fuel > 0 ? GAP : 0), barW, maintH)}
                    fill="var(--color-series-maint)"
                  />
                )}
                {active === i && (
                  <rect
                    x={x - 3}
                    y={PAD.top}
                    width={barW + 6}
                    height={plotH}
                    fill="none"
                    stroke="var(--color-ink)"
                    strokeWidth={1}
                    rx={4}
                  />
                )}
                {(data.length - 1 - i) % labelEvery === 0 && (
                  <text
                    x={cx}
                    y={H - 8}
                    textAnchor="middle"
                    className={`text-[12px] ${active === i ? 'fill-ink font-semibold' : 'fill-mute'}`}
                  >
                    {fmtMonthShort(d.month)}
                  </text>
                )}
              </g>
            );
          })}

          {!hasData && (
            <text x={W / 2} y={H / 2} textAnchor="middle" className="fill-steel text-[14px]">
              Aucune dépense sur les 12 derniers mois
            </text>
          )}
        </svg>
      </div>

      <details className="border-t border-line-soft px-4 py-3 text-sm sm:px-5">
        <summary className="cursor-pointer text-steel hover:text-ink">Voir le tableau</summary>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[420px] text-left">
            <thead className="text-steel">
              <tr>
                <th className="py-1 font-medium">Mois</th>
                <th className="py-1 text-right font-medium">Carburant</th>
                <th className="py-1 text-right font-medium">Entretien</th>
                <th className="py-1 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody>
              {data.map((d, i) => (
                <tr key={d.month} className="border-t border-line-soft">
                  <td className="py-1.5 first-letter:uppercase">{fmtMonthLong(d.month)}</td>
                  <td className="py-1.5 text-right">{fmtMad(d.fuel)}</td>
                  <td className="py-1.5 text-right">{fmtMad(d.maintenance)}</td>
                  <td className="py-1.5 text-right font-medium">{fmtMad(totals[i])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
