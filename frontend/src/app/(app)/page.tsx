import { Fuel, Gauge, Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { createFuelLog } from '@/app/actions/fuel';
import { setWorkOrderStatus } from '@/app/actions/maintenance';
import { logMileage } from '@/app/actions/vehicles';
import { ActionButton } from '@/components/action-button';
import { CostChart } from '@/components/cost-chart';
import { FormDialog } from '@/components/form-dialog';
import { FuelFields, MileageFields } from '@/components/forms';
import { Plate } from '@/components/plate';
import { ScheduleBadge, WorkOrderBadge } from '@/components/status';
import { ButtonLink, Empty, PageHeader, Section } from '@/components/ui';
import { api } from '@/lib/api';
import { describeDue, fmtKm, fmtL100, fmtMad } from '@/lib/format';
import type { FuelSummary, MonthlyCost, Overview, UpcomingSchedule, VehicleListItem, WorkOrder } from '@/lib/types';

export const metadata: Metadata = { title: 'Aperçu' };

export default async function OverviewPage() {
  const [overview, upcoming, pending, inProgress, monthly, vehicles, fuel] = await Promise.all([
    api.get<Overview>('/analytics/overview'),
    api.get<UpcomingSchedule[]>('/maintenance/upcoming'),
    api.get<WorkOrder[]>('/maintenance/work-orders?status=PENDING'),
    api.get<WorkOrder[]>('/maintenance/work-orders?status=IN_PROGRESS'),
    api.get<MonthlyCost[]>('/analytics/monthly'),
    api.get<VehicleListItem[]>('/vehicles'),
    api.get<FuelSummary>('/fuel/summary'),
  ]);

  const active = vehicles.filter((v) => v.status !== 'INACTIVE');
  const orders = [...inProgress, ...pending];
  const soon = upcoming.filter((s) => s.status.state !== 'OK' && !s.openWorkOrder);
  const thisMonth = monthly[monthly.length - 1];
  const today = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());

  if (vehicles.length === 0) {
    return (
      <>
        <PageHeader title="Aperçu" intro={<span className="inline-block first-letter:uppercase">{today}</span>} />
        <Section title="Bienvenue">
          <Empty
            title="Ajoutez votre premier camion"
            action={
              <ButtonLink href="/vehicles" variant="primary">
                <Plus className="h-4 w-4" aria-hidden /> Ajouter un véhicule
              </ButtonLink>
            }
          >
            Ensuite, programmez ses entretiens : l’application vous prévient quand ils arrivent à échéance.
          </Empty>
        </Section>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Aperçu"
        intro={<span className="inline-block first-letter:uppercase">{today}</span>}
        actions={
          <>
            <FormDialog
              title="Relever un compteur"
              trigger={
                <>
                  <Gauge className="h-4 w-4" aria-hidden /> Relever un compteur
                </>
              }
              triggerVariant="primary"
              submitLabel="Enregistrer le relevé"
              action={logMileage}
            >
              <MileageFields vehicles={active} />
            </FormDialog>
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
              <FuelFields vehicles={active} />
            </FormDialog>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* What needs attention */}
        <Section
          title="À faire"
          actions={
            <Link href="/work-orders" className="text-sm text-steel underline-offset-4 hover:text-ink hover:underline">
              Toutes les interventions
            </Link>
          }
        >
          {orders.length === 0 && soon.length === 0 ? (
            <Empty title="Rien à faire pour le moment">
              Tous les entretiens programmés sont à jour.
            </Empty>
          ) : (
            <ul className="divide-y divide-line-soft">
              {orders.map((wo) => (
                <li key={wo.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5">
                  <Link href={`/vehicles/${wo.vehicleId}`} className="shrink-0">
                    <Plate plate={wo.vehicle!.plateNumber} size="sm" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{wo.title}</p>
                    {wo.description && <p className="truncate text-sm text-steel">{wo.description}</p>}
                  </div>
                  <WorkOrderBadge status={wo.status} />
                  {wo.status === 'PENDING' ? (
                    <ActionButton action={setWorkOrderStatus.bind(null, wo.id, 'IN_PROGRESS')}>Commencer</ActionButton>
                  ) : (
                    <ActionButton action={setWorkOrderStatus.bind(null, wo.id, 'COMPLETED')} variant="primary">
                      Terminer
                    </ActionButton>
                  )}
                </li>
              ))}
              {soon.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5">
                  <Link href={`/vehicles/${s.vehicle.id}`} className="shrink-0">
                    <Plate plate={s.vehicle.plateNumber} size="sm" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{s.serviceName}</p>
                    <p className="text-sm text-steel">{describeDue(s.status)}</p>
                  </div>
                  <ScheduleBadge state={s.status.state} />
                </li>
              ))}
            </ul>
          )}
        </Section>

        {/* Ledger */}
        <Section title="Ce mois-ci">
          <dl className="divide-y divide-line-soft text-[15px]">
            <LedgerRow label="Carburant" value={fmtMad(thisMonth.fuel)} />
            <LedgerRow label="Entretien" value={fmtMad(thisMonth.maintenance)} />
            <LedgerRow label="Total" value={fmtMad(thisMonth.fuel + thisMonth.maintenance)} strong />
          </dl>
          <p className="border-t border-line px-4 pt-4 pb-1 text-sm font-medium text-steel sm:px-5">Depuis le début du suivi</p>
          <dl className="divide-y divide-line-soft text-[15px]">
            <LedgerRow label="Kilomètres parcourus" value={fmtKm(overview.fleet.kmDriven)} />
            <LedgerRow label="Consommation moyenne" value={fmtL100(fuel.litersPer100Km)} />
            <LedgerRow
              label="Coût par km"
              value={overview.costs.perKm === null ? '—' : `${overview.costs.perKm.toLocaleString('fr-MA')} DH`}
            />
            <LedgerRow
              label="Camions en service"
              value={`${overview.fleet.active} sur ${overview.fleet.total - overview.fleet.inactive}`}
            />
          </dl>
        </Section>
      </div>

      <Section title="Dépenses sur 12 mois, en dirhams" className="mt-6">
        <CostChart data={monthly} />
      </Section>
    </>
  );
}

function LedgerRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 px-4 py-2.5 sm:px-5">
      <dt className={strong ? 'font-medium' : 'text-steel'}>{label}</dt>
      <dd className={`font-display text-right whitespace-nowrap ${strong ? 'text-lg font-semibold' : 'font-medium'}`}>
        {value}
      </dd>
    </div>
  );
}
