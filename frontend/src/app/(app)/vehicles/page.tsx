import { Download, Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { createVehicle } from '@/app/actions/vehicles';
import { FormDialog } from '@/components/form-dialog';
import { VehicleFields } from '@/components/forms';
import { Plate } from '@/components/plate';
import { ScheduleBadge, VehicleBadge } from '@/components/status';
import { buttonClass, Empty, PageHeader, Section } from '@/components/ui';
import { api } from '@/lib/api';
import { describeDue, fmtKm } from '@/lib/format';
import type { VehicleListItem } from '@/lib/types';

export const metadata: Metadata = { title: 'Véhicules' };

export default async function VehiclesPage() {
  const vehicles = await api.get<VehicleListItem[]>('/vehicles');

  const addVehicle = (
    <FormDialog
      title="Ajouter un véhicule"
      trigger={
        <>
          <Plus className="h-4 w-4" aria-hidden /> Ajouter un véhicule
        </>
      }
      triggerVariant="primary"
      submitLabel="Ajouter"
      action={createVehicle}
    >
      <VehicleFields />
    </FormDialog>
  );

  return (
    <>
      <PageHeader
        title="Véhicules"
        intro={vehicles.length > 0 ? `${vehicles.length} véhicule${vehicles.length > 1 ? 's' : ''} dans votre flotte.` : undefined}
        actions={
          <>
            {vehicles.length > 0 && (
              <a href="/export/vehicles" className={buttonClass('secondary')} download>
                <Download className="h-4 w-4" aria-hidden /> Exporter
              </a>
            )}
            {addVehicle}
          </>
        }
      />

      <Section title="Flotte">
        {vehicles.length === 0 ? (
          <Empty title="Aucun véhicule">Ajoutez vos camions pour suivre leurs entretiens, leur carburant et leurs coûts.</Empty>
        ) : (
          <ul className="divide-y divide-line-soft">
            {vehicles.map((v) => (
              <li key={v.id}>
                <Link
                  href={`/vehicles/${v.id}`}
                  className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-1 px-4 py-4 hover:bg-paper sm:px-5 md:grid-cols-[150px_minmax(0,1.2fr)_minmax(0,1.4fr)_auto]"
                >
                  <Plate plate={v.plateNumber} />
                  <div className="min-w-0">
                    <p className="truncate font-medium">
                      {v.make} {v.model}
                    </p>
                    <p className="text-sm text-steel">
                      {v.year}, {fmtKm(v.currentMileage)}
                      {v.drivers.length > 0 && `, avec ${v.drivers.map((d) => d.name).join(' et ')}`}
                    </p>
                  </div>
                  <div className="col-span-2 flex min-w-0 items-center gap-2 md:col-span-1">
                    {v.nextService ? (
                      <>
                        <ScheduleBadge state={v.nextService.status.state} />
                        <span className="truncate text-sm text-steel">
                          {v.nextService.serviceName}, {describeDue(v.nextService.status)}
                        </span>
                      </>
                    ) : (
                      <span className="text-sm text-mute">Aucun entretien programmé</span>
                    )}
                  </div>
                  <div className="col-span-2 md:col-span-1 md:justify-self-end">
                    <VehicleBadge status={v.status} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}
