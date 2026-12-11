import { ArrowLeft, Fuel, Gauge, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { createFuelLog, deleteFuelLog } from '@/app/actions/fuel';
import {
  createSchedule,
  createWorkOrder,
  deleteSchedule,
  setWorkOrderStatus,
  updateSchedule,
} from '@/app/actions/maintenance';
import { deleteVehicle, logMileage, setVehicleActive, updateVehicle } from '@/app/actions/vehicles';
import { ActionButton } from '@/components/action-button';
import { FormDialog } from '@/components/form-dialog';
import { FuelFields, MileageFields, ScheduleFields, VehicleFields, WorkOrderFields } from '@/components/forms';
import { Plate } from '@/components/plate';
import { ServiceMeter } from '@/components/service-meter';
import { ScheduleBadge, VehicleBadge, WorkOrderBadge } from '@/components/status';
import { Empty, Section } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { describeDue, fmtDate, fmtKm, fmtL100, fmtLiters, fmtMad } from '@/lib/format';
import type { VehicleDetail } from '@/lib/types';

type Props = { params: Promise<{ id: string }> };

// cache(): generateMetadata and the page share one request.
const load = cache(async (id: string) => {
  try {
    return await api.get<VehicleDetail>(`/vehicles/${id}`);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) notFound();
    throw error;
  }
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const v = await load((await params).id);
  return { title: v.plateNumber };
}

export default async function VehiclePage({ params }: Props) {
  const v = await load((await params).id);
  const inactive = v.status === 'INACTIVE';
  const openOrders = v.workOrders.filter((w) => w.status !== 'COMPLETED');

  return (
    <>
      <Link href="/vehicles" className="mb-4 inline-flex items-center gap-1.5 text-sm text-steel hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Véhicules
      </Link>

      {/* Identity */}
      <header className="mb-6 flex flex-wrap items-start justify-between gap-6">
        <div className="space-y-3">
          <Plate plate={v.plateNumber} size="lg" />
          <div>
            <h1 className="font-display text-[28px] leading-tight font-semibold">
              {v.make} {v.model}
            </h1>
            <p className="text-steel">
              {v.year}, châssis {v.vin}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <VehicleBadge status={v.status} />
            <span className="font-display text-xl font-semibold">{fmtKm(v.currentMileage)}</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {!inactive && (
            <FormDialog
              title="Relever le compteur"
              trigger={
                <>
                  <Gauge className="h-4 w-4" aria-hidden /> Relever le compteur
                </>
              }
              triggerVariant="primary"
              submitLabel="Enregistrer le relevé"
              action={logMileage}
            >
              <MileageFields vehicleId={v.id} currentMileage={v.currentMileage} />
            </FormDialog>
          )}
          <FormDialog
            title="Ajouter un plein"
            trigger={
              <>
                <Fuel className="h-4 w-4" aria-hidden /> Ajouter un plein
              </>
            }
            submitLabel="Enregistrer le plein"
            action={createFuelLog}
          >
            <FuelFields vehicleId={v.id} />
          </FormDialog>
          <FormDialog
            title="Modifier le véhicule"
            trigger={<Pencil className="h-4 w-4" aria-hidden />}
            triggerLabel="Modifier le véhicule"
            submitLabel="Enregistrer"
            action={updateVehicle.bind(null, v.id)}
          >
            <VehicleFields vehicle={v} />
          </FormDialog>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          {/* Schedules */}
          <Section
            title="Entretiens programmés"
            actions={
              <FormDialog
                title="Programmer un entretien"
                trigger={
                  <>
                    <Plus className="h-4 w-4" aria-hidden /> Programmer
                  </>
                }
                triggerSize="sm"
                submitLabel="Programmer"
                action={createSchedule}
              >
                <ScheduleFields vehicleId={v.id} currentMileage={v.currentMileage} />
              </FormDialog>
            }
          >
            {v.maintenanceSchedules.length === 0 ? (
              <Empty title="Aucun entretien programmé">
                Vidange, freins, visite technique : indiquez la fréquence et l’application vous prévient à l’échéance.
              </Empty>
            ) : (
              <ul className="divide-y divide-line-soft">
                {v.maintenanceSchedules.map((s) => (
                  <li key={s.id} className="space-y-2 px-4 py-4 sm:px-5">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <p className="flex-1 font-medium">{s.serviceName}</p>
                      <ScheduleBadge state={s.status.state} />
                    </div>
                    <ServiceMeter schedule={s} currentMileage={v.currentMileage} />
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-steel">
                      <p>
                        {describeDue(s.status)}
                        <span className="text-mute">
                          {' '}
                          (tous les{' '}
                          {[s.intervalKm && fmtKm(s.intervalKm), s.intervalMonths && `${s.intervalMonths} mois`]
                            .filter(Boolean)
                            .join(' ou ')}
                          , dernier le {fmtDate(s.lastServiceDate)})
                        </span>
                      </p>
                      <div className="flex gap-1">
                        <FormDialog
                          title="Modifier l’entretien"
                          trigger={<Pencil className="h-4 w-4" aria-hidden />}
                          triggerLabel={`Modifier ${s.serviceName}`}
                          triggerVariant="ghost"
                          triggerSize="sm"
                          submitLabel="Enregistrer"
                          action={updateSchedule.bind(null, s.id)}
                        >
                          <ScheduleFields schedule={s} />
                        </FormDialog>
                        <ActionButton
                          action={deleteSchedule.bind(null, s.id)}
                          variant="ghost"
                          label={`Supprimer ${s.serviceName}`}
                          confirm={{
                            title: 'Supprimer cet entretien ?',
                            body: `« ${s.serviceName} » ne sera plus suivi. Les interventions déjà faites restent dans l’historique.`,
                          }}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </ActionButton>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          {/* Work orders */}
          <Section
            title="Interventions"
            actions={
              <FormDialog
                title="Nouvelle intervention"
                trigger={
                  <>
                    <Plus className="h-4 w-4" aria-hidden /> Ajouter
                  </>
                }
                triggerSize="sm"
                submitLabel="Ajouter"
                action={createWorkOrder}
              >
                <WorkOrderFields vehicleId={v.id} schedules={v.maintenanceSchedules} />
              </FormDialog>
            }
          >
            {v.workOrders.length === 0 ? (
              <Empty title="Aucune intervention">Les réparations et entretiens réalisés apparaîtront ici.</Empty>
            ) : (
              <ul className="divide-y divide-line-soft">
                {v.workOrders.map((wo) => (
                  <li key={wo.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{wo.title}</p>
                      <p className="text-sm text-steel">
                        {wo.status === 'COMPLETED' ? `Faite le ${fmtDate(wo.performedAt)}` : `Créée le ${fmtDate(wo.createdAt)}`}
                        {Number(wo.cost) > 0 && `, ${fmtMad(wo.cost)}`}
                      </p>
                    </div>
                    <WorkOrderBadge status={wo.status} />
                    {wo.status !== 'COMPLETED' && (
                      <ActionButton action={setWorkOrderStatus.bind(null, wo.id, 'COMPLETED')} variant="primary">
                        Terminer
                      </ActionButton>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {openOrders.length === 0 && v.workOrders.length > 0 && (
              <p className="border-t border-line-soft px-4 py-3 text-sm sm:px-5">
                <Link href="/work-orders" className="text-steel underline-offset-4 hover:text-ink hover:underline">
                  Voir toutes les interventions
                </Link>
              </p>
            )}
          </Section>
        </div>

        <div className="space-y-6">
          {/* Costs & fuel */}
          <Section title="Coûts et carburant">
            <dl className="divide-y divide-line-soft text-[15px]">
              <Row label="Consommation" value={fmtL100(v.fuelEconomy.litersPer100Km)} />
              <Row label="Carburant" value={fmtMad(v.fuelEconomy.totalCost)} />
              <Row label="Entretien" value={fmtMad(v.totalMaintenanceCost)} />
              <Row
                label="Prix moyen du litre"
                value={v.fuelEconomy.avgPricePerLiter === null ? '—' : fmtMad(v.fuelEconomy.avgPricePerLiter)}
              />
            </dl>
          </Section>

          <Section title="Derniers pleins">
            {v.fuelLogs.length === 0 ? (
              <Empty title="Aucun plein" />
            ) : (
              <ul className="divide-y divide-line-soft text-[15px]">
                {v.fuelLogs.slice(0, 8).map((f) => (
                  <li key={f.id} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
                    <div className="min-w-0 flex-1">
                      <p>
                        {fmtLiters(f.liters)}, {fmtMad(f.totalCost)}
                      </p>
                      <p className="text-sm text-steel">
                        {fmtDate(f.recordedAt)}, {fmtKm(f.odometer)}
                        {!f.fullTank && ', partiel'}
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
          </Section>

          <Section title="Derniers relevés">
            {v.mileageLogs.length === 0 ? (
              <Empty title="Aucun relevé" />
            ) : (
              <ul className="divide-y divide-line-soft text-[15px]">
                {v.mileageLogs.slice(0, 6).map((m) => (
                  <li key={m.id} className="flex justify-between px-4 py-2.5 sm:px-5">
                    <span className="text-steel">{fmtDate(m.recordedAt)}</span>
                    <span className="font-medium">{fmtKm(m.mileage)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          {v.drivers.length > 0 && (
            <Section title="Chauffeurs">
              <ul className="divide-y divide-line-soft text-[15px]">
                {v.drivers.map((d) => (
                  <li key={d.id} className="flex justify-between gap-3 px-4 py-2.5 sm:px-5">
                    <span>{d.name}</span>
                    {d.phone && (
                      <a href={`tel:${d.phone.replace(/\s/g, '')}`} className="text-steel hover:text-ink">
                        {d.phone}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <div className="flex flex-wrap gap-2">
            <ActionButton action={setVehicleActive.bind(null, v.id, inactive)} size="md">
              {inactive ? 'Remettre en service' : 'Mettre hors service'}
            </ActionButton>
            <ActionButton
              action={deleteVehicle.bind(null, v.id)}
              variant="ghost"
              size="md"
              confirm={{
                title: `Supprimer ${v.plateNumber} ?`,
                body: 'Tout son historique (entretiens, interventions, pleins, relevés) sera définitivement supprimé. Pour garder l’historique, mettez-le plutôt hors service.',
              }}
            >
              <Trash2 className="h-4 w-4" aria-hidden /> Supprimer
            </ActionButton>
          </div>
        </div>
      </div>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 px-4 py-2.5 sm:px-5">
      <dt className="text-steel">{label}</dt>
      <dd className="font-display font-medium whitespace-nowrap">{value}</dd>
    </div>
  );
}
