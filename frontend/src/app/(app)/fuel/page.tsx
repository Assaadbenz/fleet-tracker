import { Fuel, Trash2 } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { createFuelLog, deleteFuelLog } from '@/app/actions/fuel';
import { ActionButton } from '@/components/action-button';
import { FormDialog } from '@/components/form-dialog';
import { FuelFields } from '@/components/forms';
import { Plate } from '@/components/plate';
import { Empty, PageHeader, Section } from '@/components/ui';
import { api } from '@/lib/api';
import { fmtDate, fmtKm, fmtL100, fmtLiters, fmtMad } from '@/lib/format';
import type { FuelLog, FuelSummary, VehicleListItem } from '@/lib/types';

export const metadata: Metadata = { title: 'Carburant' };

const FUEL_LABEL: Record<string, string> = { DIESEL: 'Gasoil', ESSENCE: 'Essence', ADBLUE: 'AdBlue' };

const PAGE = 30;

export default async function FuelPage({ searchParams }: { searchParams: Promise<{ all?: string }> }) {
  const showAll = (await searchParams).all === '1';
  const [summary, logs, vehicles] = await Promise.all([
    api.get<FuelSummary>('/fuel/summary'),
    api.get<FuelLog[]>('/fuel'),
    api.get<VehicleListItem[]>('/vehicles'),
  ]);

  return (
    <>
      <PageHeader
        title="Carburant"
        intro={
          summary.totalRefills > 0
            ? `${summary.totalRefills} pleins, ${fmtLiters(summary.totalLiters)} pour ${fmtMad(summary.totalCost)}.`
            : 'Enregistrez chaque plein pour suivre la consommation de vos camions.'
        }
        actions={
          vehicles.length > 0 && (
            <FormDialog
              title="Ajouter un plein"
              trigger={
                <>
                  <Fuel className="h-4 w-4" aria-hidden /> Ajouter un plein
                </>
              }
              triggerVariant="primary"
              submitLabel="Enregistrer le plein"
              action={createFuelLog}
            >
              <FuelFields vehicles={vehicles} />
            </FormDialog>
          )
        }
      />

      {summary.perVehicle.length > 0 && (
        <Section title="Consommation par camion" className="mb-6">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-[15px]">
              <thead className="text-sm text-steel">
                <tr className="border-b border-line-soft">
                  <th className="px-4 py-2.5 font-medium sm:px-5">Camion</th>
                  <th className="px-4 py-2.5 text-right font-medium">Consommation</th>
                  <th className="px-4 py-2.5 text-right font-medium">Prix moyen / L</th>
                  <th className="px-4 py-2.5 text-right font-medium sm:pr-5">Dépensé</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {summary.perVehicle.map((row) => (
                  <tr key={row.vehicle.id}>
                    <td className="px-4 py-2.5 sm:px-5">
                      <Link href={`/vehicles/${row.vehicle.id}`} className="inline-flex items-center gap-3">
                        <Plate plate={row.vehicle.plateNumber} size="sm" />
                        <span className="text-steel">
                          {row.vehicle.make} {row.vehicle.model}
                        </span>
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 text-right font-medium">{fmtL100(row.litersPer100Km)}</td>
                    <td className="px-4 py-2.5 text-right">
                      {row.avgPricePerLiter === null ? '—' : fmtMad(row.avgPricePerLiter)}
                    </td>
                    <td className="px-4 py-2.5 text-right sm:pr-5">{fmtMad(row.totalCost)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-line font-medium">
                  <td className="px-4 py-2.5 sm:px-5">Toute la flotte</td>
                  <td className="px-4 py-2.5 text-right">{fmtL100(summary.litersPer100Km)}</td>
                  <td className="px-4 py-2.5 text-right">
                    {summary.avgPricePerLiter === null ? '—' : fmtMad(summary.avgPricePerLiter)}
                  </td>
                  <td className="px-4 py-2.5 text-right sm:pr-5">{fmtMad(summary.totalCost)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </Section>
      )}

      <Section title="Historique des pleins">
        {logs.length === 0 ? (
          <Empty title="Aucun plein enregistré">
            La consommation se calcule à partir de deux pleins complets sur le même camion.
          </Empty>
        ) : (
          <ul className="divide-y divide-line-soft">
            {(showAll ? logs : logs.slice(0, PAGE)).map((f) => (
              <li key={f.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 sm:px-5">
                <Link href={`/vehicles/${f.vehicleId}`} className="shrink-0">
                  <Plate plate={f.vehicle!.plateNumber} size="sm" />
                </Link>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {fmtLiters(f.liters)} de {FUEL_LABEL[f.fuelType]?.toLowerCase() ?? f.fuelType}, {fmtMad(f.totalCost)}
                  </p>
                  <p className="text-sm text-steel">
                    {fmtDate(f.recordedAt)}, {fmtKm(f.odometer)}
                    {f.stationName && `, ${f.stationName}`}
                    {!f.fullTank && ', plein partiel'}
                  </p>
                </div>
                <ActionButton
                  action={deleteFuelLog.bind(null, f.id)}
                  variant="ghost"
                  label="Supprimer ce plein"
                  confirm={{ title: 'Supprimer ce plein ?', body: 'La consommation sera recalculée.' }}
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </ActionButton>
              </li>
            ))}
          </ul>
        )}
        {!showAll && logs.length > PAGE && (
          <p className="border-t border-line-soft px-4 py-3 text-sm sm:px-5">
            <Link href="/fuel?all=1" className="text-steel underline-offset-4 hover:text-ink hover:underline">
              Afficher les {logs.length} pleins
            </Link>
          </p>
        )}
      </Section>
    </>
  );
}
