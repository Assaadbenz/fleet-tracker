// Shapes returned by the fleet API.

export type VehicleStatus = 'ACTIVE' | 'MAINTENANCE' | 'INACTIVE';
export type WorkOrderStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';
export type ScheduleState = 'OK' | 'DUE_SOON' | 'OVERDUE';

export interface ScheduleStatus {
  state: ScheduleState;
  remainingKm: number | null;
  daysLeft: number | null;
}

export interface VehicleRef {
  id: string;
  plateNumber: string;
  make: string;
  model: string;
}

export interface VehicleListItem extends VehicleRef {
  vin: string;
  year: number;
  currentMileage: number;
  status: VehicleStatus;
  openWorkOrders: number;
  scheduleCount: number;
  drivers: { id: string; name: string }[];
  nextService: { id: string; serviceName: string; status: ScheduleStatus } | null;
}

export interface Schedule {
  id: string;
  vehicleId: string;
  serviceName: string;
  intervalKm: number | null;
  intervalMonths: number | null;
  lastServiceMileage: number | null;
  lastServiceDate: string | null;
  nextDueMileage: number | null;
  nextDueDate: string | null;
  status: ScheduleStatus;
}

export interface UpcomingSchedule extends Schedule {
  vehicle: VehicleRef & { currentMileage: number };
  openWorkOrder: { id: string; status: WorkOrderStatus } | null;
}

export interface WorkOrder {
  id: string;
  vehicleId: string;
  scheduleId: string | null;
  title: string;
  description: string | null;
  status: WorkOrderStatus;
  cost: string;
  performedAt: string | null;
  createdAt: string;
  vehicle?: VehicleRef;
  schedule: { id: string; serviceName: string } | null;
}

export interface MileageLog {
  id: string;
  mileage: number;
  recordedAt: string;
}

export interface FuelLog {
  id: string;
  vehicleId: string;
  liters: string;
  totalCost: string;
  odometer: number;
  fuelType: string;
  fullTank: boolean;
  stationName: string | null;
  recordedAt: string;
  vehicle?: VehicleRef;
}

export interface FuelEconomy {
  litersPer100Km: number | null;
  measuredKm: number;
  totalLiters: number;
  totalCost: number;
  avgPricePerLiter: number | null;
}

export interface VehicleDetail extends Omit<VehicleListItem, 'nextService' | 'openWorkOrders' | 'scheduleCount' | 'drivers'> {
  maintenanceSchedules: Schedule[];
  workOrders: WorkOrder[];
  mileageLogs: MileageLog[];
  fuelLogs: FuelLog[];
  drivers: { id: string; name: string; phone: string | null }[];
  fuelEconomy: FuelEconomy;
  totalMaintenanceCost: number;
}

export interface FuelSummary {
  totalRefills: number;
  totalLiters: number;
  totalCost: number;
  avgPricePerLiter: number | null;
  litersPer100Km: number | null;
  perVehicle: (FuelEconomy & { vehicle: VehicleRef; refills: number })[];
}

export interface Driver {
  id: string;
  name: string;
  phone: string | null;
  licenseNumber: string | null;
  licenseExpiry: string | null;
  vehicleId: string | null;
  notes: string | null;
  vehicle: VehicleRef | null;
}

export interface Overview {
  fleet: {
    total: number;
    active: number;
    maintenance: number;
    inactive: number;
    availabilityRate: number | null;
    totalOdometerKm: number;
    kmDriven: number;
  };
  costs: { maintenance: number; fuel: number; total: number; perKm: number | null };
  fuel: { liters: number };
  workOrders: { pending: number; inProgress: number; completed: number };
}

export interface MonthlyCost {
  month: string; // YYYY-MM
  fuel: number;
  maintenance: number;
}

export interface Profile {
  id: string;
  email: string;
  tenantName: string;
}
