import { toDateInput } from '@/lib/format';
import type { Driver, Schedule, VehicleRef, WorkOrder } from '@/lib/types';
import { Field, Input, Select, Textarea } from './ui';

type VehicleOption = VehicleRef & { currentMileage?: number; status?: string };

/** Vehicle picker. Hidden when a single vehicle is fixed. */
function VehicleField({ vehicles, vehicleId }: { vehicles: VehicleOption[]; vehicleId?: string }) {
  if (vehicleId) return <input type="hidden" name="vehicleId" value={vehicleId} />;
  return (
    <Field label="Véhicule">
      <Select name="vehicleId" required defaultValue="">
        <option value="" disabled>
          Choisir un véhicule
        </option>
        {vehicles.map((v) => (
          <option key={v.id} value={v.id}>
            {v.plateNumber} ({v.make} {v.model})
            {v.currentMileage !== undefined ? `, ${v.currentMileage.toLocaleString('fr-MA')} km` : ''}
          </option>
        ))}
      </Select>
    </Field>
  );
}

export function MileageFields({
  vehicles = [],
  vehicleId,
  currentMileage,
}: {
  vehicles?: VehicleOption[];
  vehicleId?: string;
  currentMileage?: number;
}) {
  return (
    <>
      <VehicleField vehicles={vehicles} vehicleId={vehicleId} />
      <Field
        label="Kilométrage au compteur"
        hint={
          currentMileage !== undefined
            ? `Dernier relevé : ${currentMileage.toLocaleString('fr-MA')} km`
            : 'Les entretiens arrivés à échéance seront ajoutés aux interventions.'
        }
      >
        <Input name="mileage" type="number" inputMode="numeric" min={currentMileage ?? 0} step={1} required />
      </Field>
    </>
  );
}

export function FuelFields({ vehicles = [], vehicleId }: { vehicles?: VehicleOption[]; vehicleId?: string }) {
  return (
    <>
      <VehicleField vehicles={vehicles} vehicleId={vehicleId} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Litres">
          <Input name="liters" type="number" inputMode="decimal" min={0.01} step={0.01} required />
        </Field>
        <Field label="Montant (DH)">
          <Input name="totalCost" type="number" inputMode="decimal" min={0.01} step={0.01} required />
        </Field>
      </div>
      <Field label="Compteur (km)">
        <Input name="odometer" type="number" inputMode="numeric" min={0} step={1} required />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date" hint="Changez-la pour un ancien ticket.">
          <Input name="recordedAt" type="date" defaultValue={toDateInput(new Date())} max={toDateInput(new Date())} />
        </Field>
        <Field label="Station">
          <Input name="stationName" list="stations" maxLength={80} placeholder="Afriquia, Shell…" />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Carburant">
          <Select name="fuelType" defaultValue="DIESEL">
            <option value="DIESEL">Gasoil</option>
            <option value="ESSENCE">Essence</option>
            <option value="ADBLUE">AdBlue</option>
          </Select>
        </Field>
        <label className="flex items-end gap-2 pb-2.5 text-[15px]">
          <input type="checkbox" name="fullTank" defaultChecked className="h-5 w-5 accent-ink" />
          Plein complet
        </label>
      </div>
      <p className="text-[13px] text-steel">
        La consommation est calculée entre deux pleins complets.
      </p>
    </>
  );
}

export function VehicleFields({
  vehicle,
}: {
  vehicle?: { plateNumber: string; vin: string; make: string; model: string; year: number };
}) {
  return (
    <>
      <Field label="Immatriculation" hint="Format marocain : 12345-A-26">
        <Input name="plateNumber" required maxLength={32} defaultValue={vehicle?.plateNumber} autoCapitalize="characters" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Marque">
          <Input name="make" required maxLength={60} defaultValue={vehicle?.make} placeholder="Volvo" />
        </Field>
        <Field label="Modèle">
          <Input name="model" required maxLength={60} defaultValue={vehicle?.model} placeholder="FH 500" />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Année">
          <Input
            name="year"
            type="number"
            inputMode="numeric"
            required
            min={1950}
            max={new Date().getFullYear() + 2}
            defaultValue={vehicle?.year}
          />
        </Field>
        <Field label="N° de châssis (VIN)">
          <Input name="vin" required maxLength={32} defaultValue={vehicle?.vin} autoCapitalize="characters" />
        </Field>
      </div>
      {!vehicle && (
        <Field label="Kilométrage actuel">
          <Input name="currentMileage" type="number" inputMode="numeric" min={0} step={1} defaultValue={0} required />
        </Field>
      )}
    </>
  );
}

export function ScheduleFields({
  vehicleId,
  schedule,
  currentMileage,
}: {
  vehicleId?: string;
  schedule?: Schedule;
  currentMileage?: number;
}) {
  return (
    <>
      {vehicleId && <input type="hidden" name="vehicleId" value={vehicleId} />}
      <Field label="Entretien">
        <Input
          name="serviceName"
          required
          maxLength={120}
          list="services"
          defaultValue={schedule?.serviceName}
          placeholder="Vidange moteur"
        />
      </Field>
      <fieldset>
        <legend className="mb-1 text-sm font-medium">À refaire tous les</legend>
        <div className="grid grid-cols-2 gap-3">
          <Input
            name="intervalKm"
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            placeholder="km"
            aria-label="Intervalle en km"
            defaultValue={schedule?.intervalKm ?? undefined}
          />
          <Input
            name="intervalMonths"
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            placeholder="mois"
            aria-label="Intervalle en mois"
            defaultValue={schedule?.intervalMonths ?? undefined}
          />
        </div>
        <p className="mt-1 text-[13px] text-steel">En km, en mois, ou les deux : le premier atteint compte.</p>
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Dernier fait à (km)">
          <Input
            name="lastServiceMileage"
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            placeholder={currentMileage !== undefined ? String(currentMileage) : undefined}
            defaultValue={schedule?.lastServiceMileage ?? undefined}
          />
        </Field>
        <Field label="Dernier fait le">
          <Input
            name="lastServiceDate"
            type="date"
            max={toDateInput(new Date())}
            defaultValue={toDateInput(schedule?.lastServiceDate) || (schedule ? '' : toDateInput(new Date()))}
          />
        </Field>
      </div>
      {!schedule && (
        <p className="text-[13px] text-steel">Laissez vide pour compter à partir d’aujourd’hui et du kilométrage actuel.</p>
      )}
    </>
  );
}

export function WorkOrderFields({
  vehicles = [],
  vehicleId,
  workOrder,
  schedules = [],
}: {
  vehicles?: VehicleOption[];
  vehicleId?: string;
  workOrder?: WorkOrder;
  schedules?: Schedule[];
}) {
  return (
    <>
      {!workOrder && <VehicleField vehicles={vehicles} vehicleId={vehicleId} />}
      <Field label="Intervention">
        <Input name="title" required maxLength={200} defaultValue={workOrder?.title} placeholder="Remplacement plaquettes" />
      </Field>
      {!workOrder && schedules.length > 0 && (
        <Field label="Entretien programmé lié" hint="Terminer l’intervention relancera cet entretien.">
          <Select name="scheduleId" defaultValue="">
            <option value="">Aucun</option>
            {schedules.map((s) => (
              <option key={s.id} value={s.id}>
                {s.serviceName}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <Field label="Détails">
        <Textarea name="description" maxLength={5000} rows={3} defaultValue={workOrder?.description ?? ''} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Coût (DH)">
          <Input
            name="cost"
            type="number"
            inputMode="decimal"
            min={0}
            step={0.01}
            defaultValue={workOrder ? Number(workOrder.cost) : undefined}
          />
        </Field>
        {workOrder?.status === 'COMPLETED' && (
          <Field label="Réalisée le">
            <Input name="performedAt" type="date" max={toDateInput(new Date())} defaultValue={toDateInput(workOrder.performedAt)} />
          </Field>
        )}
      </div>
    </>
  );
}

export function DriverFields({ driver, vehicles }: { driver?: Driver; vehicles: VehicleOption[] }) {
  return (
    <>
      <Field label="Nom">
        <Input name="name" required maxLength={120} defaultValue={driver?.name} autoComplete="off" />
      </Field>
      <Field label="Téléphone">
        <Input name="phone" type="tel" maxLength={40} defaultValue={driver?.phone ?? ''} placeholder="06 61 12 34 56" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="N° de permis">
          <Input name="licenseNumber" maxLength={40} defaultValue={driver?.licenseNumber ?? ''} />
        </Field>
        <Field label="Permis valable jusqu’au">
          <Input name="licenseExpiry" type="date" defaultValue={toDateInput(driver?.licenseExpiry)} />
        </Field>
      </div>
      <Field label="Camion attribué">
        <Select name="vehicleId" defaultValue={driver?.vehicleId ?? ''}>
          <option value="">Aucun</option>
          {vehicles.map((v) => (
            <option key={v.id} value={v.id}>
              {v.plateNumber} ({v.make} {v.model})
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Notes">
        <Textarea name="notes" maxLength={2000} rows={2} defaultValue={driver?.notes ?? ''} />
      </Field>
    </>
  );
}

/** Suggestion lists shared by every form on the page (rendered once). */
export function Datalists() {
  return (
    <>
      <datalist id="stations">
        {['Afriquia', 'TotalEnergies', 'Shell', 'Winxo', 'Petrom', 'Ziz'].map((v) => (
          <option key={v} value={v} />
        ))}
      </datalist>
      <datalist id="services">
        {[
          'Vidange moteur et filtres',
          'Contrôle freinage',
          'Visite technique',
          'Graissage',
          'Pneumatiques',
          'Assurance',
          'Vignette',
        ].map((v) => (
          <option key={v} value={v} />
        ))}
      </datalist>
    </>
  );
}
