import { AlertTriangle, CheckCircle2, Clock, PauseCircle, Wrench } from 'lucide-react';
import type { ScheduleState, VehicleStatus, WorkOrderStatus } from '@/lib/types';

/** Status always carries an icon and a word, never colour alone. */
function Pill({ tone, icon, children }: { tone: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[13px] font-medium whitespace-nowrap ${tone}`}>
      {icon}
      {children}
    </span>
  );
}

const ICON = 'h-3.5 w-3.5 shrink-0';

export function ScheduleBadge({ state }: { state: ScheduleState }) {
  if (state === 'OVERDUE')
    return (
      <Pill tone="bg-over-wash text-over" icon={<AlertTriangle className={ICON} aria-hidden />}>
        En retard
      </Pill>
    );
  if (state === 'DUE_SOON')
    return (
      <Pill tone="bg-soon-wash text-soon" icon={<Clock className={ICON} aria-hidden />}>
        Bientôt
      </Pill>
    );
  return (
    <Pill tone="bg-good-wash text-good" icon={<CheckCircle2 className={ICON} aria-hidden />}>
      À jour
    </Pill>
  );
}

export function VehicleBadge({ status }: { status: VehicleStatus }) {
  if (status === 'MAINTENANCE')
    return (
      <Pill tone="bg-soon-wash text-soon" icon={<Wrench className={ICON} aria-hidden />}>
        À l’atelier
      </Pill>
    );
  if (status === 'INACTIVE')
    return (
      <Pill tone="bg-line-soft text-steel" icon={<PauseCircle className={ICON} aria-hidden />}>
        Hors service
      </Pill>
    );
  return (
    <Pill tone="bg-good-wash text-good" icon={<CheckCircle2 className={ICON} aria-hidden />}>
      En service
    </Pill>
  );
}

export const WORK_ORDER_LABEL: Record<WorkOrderStatus, string> = {
  PENDING: 'À faire',
  IN_PROGRESS: 'En cours',
  COMPLETED: 'Terminée',
};

export function WorkOrderBadge({ status }: { status: WorkOrderStatus }) {
  if (status === 'PENDING')
    return (
      <Pill tone="bg-signal-wash text-soon" icon={<Clock className={ICON} aria-hidden />}>
        À faire
      </Pill>
    );
  if (status === 'IN_PROGRESS')
    return (
      <Pill tone="bg-[#e7f0fb] text-[#1d5fae]" icon={<Wrench className={ICON} aria-hidden />}>
        En cours
      </Pill>
    );
  return (
    <Pill tone="bg-good-wash text-good" icon={<CheckCircle2 className={ICON} aria-hidden />}>
      Terminée
    </Pill>
  );
}
