import { Download, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { createWorkOrder, deleteWorkOrder, setWorkOrderStatus, updateWorkOrder } from '@/app/actions/maintenance';
import { ActionButton } from '@/components/action-button';
import { FormDialog } from '@/components/form-dialog';
import { WorkOrderFields } from '@/components/forms';
import { Plate } from '@/components/plate';
import { WorkOrderBadge } from '@/components/status';
import { buttonClass, Empty, PageHeader, Section } from '@/components/ui';
import { api } from '@/lib/api';
import { fmtDate, fmtMad } from '@/lib/format';
import type { VehicleListItem, WorkOrder, WorkOrderStatus } from '@/lib/types';

export const metadata: Metadata = { title: 'Interventions' };

const FILTERS: { key: 'open' | WorkOrderStatus | 'all'; label: string }[] = [
  { key: 'open', label: 'À faire et en cours' },
  { key: 'COMPLETED', label: 'Terminées' },
  { key: 'all', label: 'Toutes' },
];

export default async function WorkOrdersPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const { f = 'open' } = await searchParams;
  const filter = FILTERS.find((x) => x.key === f)?.key ?? 'open';

  const [all, vehicles] = await Promise.all([
    api.get<WorkOrder[]>('/maintenance/work-orders'),
    api.get<VehicleListItem[]>('/vehicles'),
  ]);

  const orders = all.filter((w) =>
    filter === 'all' ? true : filter === 'open' ? w.status !== 'COMPLETED' : w.status === filter,
  );
  // Open work first (in progress, then to do); completed by most recent.
  const rank = { IN_PROGRESS: 0, PENDING: 1, COMPLETED: 2 } as const;
  orders.sort((a, b) => rank[a.status] - rank[b.status]);

  const spent = all.filter((w) => w.status === 'COMPLETED').reduce((s, w) => s + Number(w.cost), 0);

  return (
    <>
      <PageHeader
        title="Interventions"
        intro={`Réparations et entretiens. ${fmtMad(spent)} dépensés au total.`}
        actions={
          <>
            {all.length > 0 && (
              <a href="/export/work-orders" className={buttonClass('secondary')} download>
                <Download className="h-4 w-4" aria-hidden /> Exporter
              </a>
            )}
            {vehicles.length > 0 && (
              <FormDialog
                title="Nouvelle intervention"
                trigger={
                  <>
                    <Plus className="h-4 w-4" aria-hidden /> Nouvelle intervention
                  </>
                }
                triggerVariant="primary"
                submitLabel="Ajouter"
                action={createWorkOrder}
              >
                <WorkOrderFields vehicles={vehicles} />
              </FormDialog>
            )}
          </>
        }
      />

      <nav aria-label="Filtrer les interventions" className="mb-4 flex flex-wrap gap-1">
        {FILTERS.map((x) => (
          <Link
            key={x.key}
            href={x.key === 'open' ? '/work-orders' : `/work-orders?f=${x.key}`}
            aria-current={filter === x.key ? 'page' : undefined}
            className={`rounded-full px-3 py-1.5 text-sm ${
              filter === x.key ? 'bg-ink text-white' : 'text-steel hover:bg-line-soft hover:text-ink'
            }`}
          >
            {x.label}
          </Link>
        ))}
      </nav>

      <Section title={FILTERS.find((x) => x.key === filter)!.label}>
        {orders.length === 0 ? (
          <Empty title={filter === 'open' ? 'Rien à faire' : 'Aucune intervention'}>
            {filter === 'open'
              ? 'Les entretiens arrivés à échéance apparaîtront ici automatiquement.'
              : 'Les interventions terminées apparaîtront ici.'}
          </Empty>
        ) : (
          <ul className="divide-y divide-line-soft">
            {orders.map((wo) => (
              <li key={wo.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 sm:px-5">
                <Link href={`/vehicles/${wo.vehicleId}`} className="shrink-0">
                  <Plate plate={wo.vehicle!.plateNumber} size="sm" />
                </Link>
                <div className="min-w-0 flex-1 basis-56">
                  <p className="font-medium">{wo.title}</p>
                  <p className="text-sm text-steel">
                    {wo.status === 'COMPLETED' ? `Faite le ${fmtDate(wo.performedAt)}` : `Créée le ${fmtDate(wo.createdAt)}`}
                    {Number(wo.cost) > 0 && `, ${fmtMad(wo.cost)}`}
                    {wo.schedule && <span className="text-mute">, entretien programmé</span>}
                  </p>
                  {wo.description && <p className="mt-0.5 line-clamp-2 text-sm text-steel">{wo.description}</p>}
                </div>
                <WorkOrderBadge status={wo.status} />
                <div className="flex items-center gap-1">
                  {wo.status === 'PENDING' && (
                    <ActionButton action={setWorkOrderStatus.bind(null, wo.id, 'IN_PROGRESS')}>Commencer</ActionButton>
                  )}
                  {wo.status !== 'COMPLETED' && (
                    <ActionButton action={setWorkOrderStatus.bind(null, wo.id, 'COMPLETED')} variant="primary">
                      Terminer
                    </ActionButton>
                  )}
                  <FormDialog
                    title="Modifier l’intervention"
                    trigger={<Pencil className="h-4 w-4" aria-hidden />}
                    triggerLabel={`Modifier ${wo.title}`}
                    triggerVariant="ghost"
                    triggerSize="sm"
                    submitLabel="Enregistrer"
                    action={updateWorkOrder.bind(null, wo.id)}
                  >
                    <WorkOrderFields workOrder={wo} />
                  </FormDialog>
                  <ActionButton
                    action={deleteWorkOrder.bind(null, wo.id)}
                    variant="ghost"
                    label={`Supprimer ${wo.title}`}
                    confirm={{
                      title: 'Supprimer cette intervention ?',
                      body: `« ${wo.title} » et son coût seront retirés de l’historique.`,
                    }}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </ActionButton>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}
