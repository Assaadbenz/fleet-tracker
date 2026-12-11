import { AlertTriangle, Pencil, Phone, Plus, Trash2 } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { createDriver, deleteDriver, updateDriver } from '@/app/actions/drivers';
import { ActionButton } from '@/components/action-button';
import { FormDialog } from '@/components/form-dialog';
import { DriverFields } from '@/components/forms';
import { Plate } from '@/components/plate';
import { Empty, PageHeader, Section } from '@/components/ui';
import { api } from '@/lib/api';
import { fmtDate } from '@/lib/format';
import type { Driver, VehicleListItem } from '@/lib/types';

export const metadata: Metadata = { title: 'Chauffeurs' };

const DAY = 24 * 60 * 60 * 1000;

function licenseWarning(expiry: string | null): { tone: string; text: string } | null {
  if (!expiry) return null;
  const days = Math.floor((new Date(expiry).getTime() - Date.now()) / DAY);
  if (days < 0) return { tone: 'text-over', text: `Permis expiré depuis le ${fmtDate(expiry)}` };
  if (days <= 30) return { tone: 'text-soon', text: `Permis expire le ${fmtDate(expiry)}` };
  return null;
}

export default async function DriversPage() {
  const [drivers, vehicles] = await Promise.all([
    api.get<Driver[]>('/drivers'),
    api.get<VehicleListItem[]>('/vehicles'),
  ]);

  return (
    <>
      <PageHeader
        title="Chauffeurs"
        intro="Coordonnées, permis et camion attribué."
        actions={
          <FormDialog
            title="Ajouter un chauffeur"
            trigger={
              <>
                <Plus className="h-4 w-4" aria-hidden /> Ajouter un chauffeur
              </>
            }
            triggerVariant="primary"
            submitLabel="Ajouter"
            action={createDriver}
          >
            <DriverFields vehicles={vehicles} />
          </FormDialog>
        }
      />

      <Section title="Équipe">
        {drivers.length === 0 ? (
          <Empty title="Aucun chauffeur">
            Ajoutez vos chauffeurs pour garder leurs coordonnées et être prévenu avant l’expiration de leur permis.
          </Empty>
        ) : (
          <ul className="divide-y divide-line-soft">
            {drivers.map((d) => {
              const warning = licenseWarning(d.licenseExpiry);
              return (
                <li key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 sm:px-5">
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="font-medium">{d.name}</p>
                    <p className="text-sm text-steel">
                      {d.licenseNumber ? `Permis ${d.licenseNumber}` : 'Permis non renseigné'}
                      {d.licenseExpiry && !warning && `, valable jusqu’au ${fmtDate(d.licenseExpiry)}`}
                    </p>
                    {warning && (
                      <p className={`mt-0.5 flex items-center gap-1 text-sm font-medium ${warning.tone}`}>
                        <AlertTriangle className="h-3.5 w-3.5" aria-hidden /> {warning.text}
                      </p>
                    )}
                  </div>
                  {d.vehicle ? (
                    <Link href={`/vehicles/${d.vehicle.id}`}>
                      <Plate plate={d.vehicle.plateNumber} size="sm" />
                    </Link>
                  ) : (
                    <span className="text-sm text-mute">Sans camion</span>
                  )}
                  <div className="flex items-center gap-1">
                    {d.phone && (
                      <a
                        href={`tel:${d.phone.replace(/\s/g, '')}`}
                        className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-sm text-steel hover:bg-line-soft hover:text-ink"
                      >
                        <Phone className="h-4 w-4" aria-hidden /> {d.phone}
                      </a>
                    )}
                    <FormDialog
                      title="Modifier le chauffeur"
                      trigger={<Pencil className="h-4 w-4" aria-hidden />}
                      triggerLabel={`Modifier ${d.name}`}
                      triggerVariant="ghost"
                      triggerSize="sm"
                      submitLabel="Enregistrer"
                      action={updateDriver.bind(null, d.id)}
                    >
                      <DriverFields driver={d} vehicles={vehicles} />
                    </FormDialog>
                    <ActionButton
                      action={deleteDriver.bind(null, d.id)}
                      variant="ghost"
                      label={`Supprimer ${d.name}`}
                      confirm={{ title: `Supprimer ${d.name} ?`, body: 'Ses coordonnées seront supprimées.' }}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </ActionButton>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Section>
    </>
  );
}
