/**
 * Local development seed: creates an owner account and a small sample fleet
 * so the UI has something to show. Refuses to run in production or on a
 * database that already has an owner.
 *
 *   SEED_EMAIL=me@example.com SEED_PASSWORD='a-long-password' npm run prisma:seed
 */
import { PrismaClient, UserRole, WorkOrderStatus } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();
const DAY = 24 * 60 * 60 * 1000;

function addMonths(date: Date, months: number) {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed a production database.');
  }
  if ((await prisma.user.count()) > 0) {
    console.log('Database already has an owner account: nothing to do.');
    return;
  }

  const email = (process.env.SEED_EMAIL ?? 'dev@fleet.local').toLowerCase();
  const password = process.env.SEED_PASSWORD ?? 'dev-password-123';

  const tenant = await prisma.tenant.create({ data: { name: 'Transports Atlas' } });
  const owner = await prisma.user.create({
    data: { email, passwordHash: await bcrypt.hash(password, 12), role: UserRole.ADMIN, tenantId: tenant.id },
  });

  const now = Date.now();
  const trucks = [
    {
      plateNumber: '10482-A-26',
      vin: 'YV2RT40A5KB123456',
      make: 'Volvo',
      model: 'FH 500',
      year: 2021,
      start: 212_000,
      perDay: 520,
    },
    {
      plateNumber: '58291-B-20',
      vin: 'WDB9634031L987654',
      make: 'Mercedes-Benz',
      model: 'Actros 1845',
      year: 2019,
      start: 388_000,
      perDay: 430,
    },
    {
      plateNumber: '34910-D-6',
      vin: 'XLRTE47MS0E654321',
      make: 'DAF',
      model: 'XF 480',
      year: 2022,
      start: 96_000,
      perDay: 610,
    },
    {
      plateNumber: '7731-H-1',
      vin: 'VF611A167KD111222',
      make: 'Renault Trucks',
      model: 'T 480',
      year: 2018,
      start: 455_000,
      perDay: 0,
    },
  ];

  for (const t of trucks) {
    const days = 120;
    const finalMileage = t.start + t.perDay * days;
    const vehicle = await prisma.vehicle.create({
      data: {
        tenantId: tenant.id,
        plateNumber: t.plateNumber,
        vin: t.vin,
        make: t.make,
        model: t.model,
        year: t.year,
        currentMileage: finalMileage,
        status: t.perDay === 0 ? 'INACTIVE' : 'ACTIVE',
      },
    });

    // Weekly mileage readings and fill-ups over the last 120 days.
    for (let d = days; d >= 0; d -= 7) {
      const at = new Date(now - d * DAY);
      const mileage = t.start + t.perDay * (days - d);
      await prisma.mileageLog.create({
        data: { tenantId: tenant.id, vehicleId: vehicle.id, recordedByUserId: owner.id, mileage, recordedAt: at },
      });
      if (t.perDay > 0 && d < days) {
        const liters = Math.round(t.perDay * 7 * (0.31 + Math.random() * 0.05));
        await prisma.fuelLog.create({
          data: {
            tenantId: tenant.id,
            vehicleId: vehicle.id,
            recordedByUserId: owner.id,
            liters,
            totalCost: Math.round(liters * 12.4 * 100) / 100,
            odometer: mileage,
            fullTank: true,
            stationName: ['Afriquia', 'TotalEnergies', 'Shell', 'Winxo'][Math.floor(Math.random() * 4)],
            recordedAt: at,
          },
        });
      }
    }

    const services = [
      {
        serviceName: 'Vidange moteur et filtres',
        intervalKm: 60_000,
        intervalMonths: 12,
        sinceKm: 57_400,
        sinceDays: 200,
      },
      { serviceName: 'Contrôle freinage', intervalKm: 100_000, intervalMonths: null, sinceKm: 41_000, sinceDays: 90 },
      { serviceName: 'Visite technique', intervalKm: null, intervalMonths: 6, sinceKm: 0, sinceDays: 175 },
    ];
    for (const s of services) {
      const lastServiceMileage = Math.max(0, finalMileage - s.sinceKm);
      const lastServiceDate = new Date(now - s.sinceDays * DAY);
      await prisma.maintenanceSchedule.create({
        data: {
          tenantId: tenant.id,
          vehicleId: vehicle.id,
          serviceName: s.serviceName,
          intervalKm: s.intervalKm,
          intervalMonths: s.intervalMonths,
          lastServiceMileage,
          lastServiceDate,
          nextDueMileage: s.intervalKm ? lastServiceMileage + s.intervalKm : null,
          nextDueDate: s.intervalMonths ? addMonths(lastServiceDate, s.intervalMonths) : null,
        },
      });
    }

    await prisma.workOrder.create({
      data: {
        tenantId: tenant.id,
        vehicleId: vehicle.id,
        title: 'Remplacement pneus essieu avant',
        status: WorkOrderStatus.COMPLETED,
        cost: 9800,
        performedAt: new Date(now - 45 * DAY),
        createdAt: new Date(now - 47 * DAY),
      },
    });
  }

  await prisma.driver.createMany({
    data: [
      {
        tenantId: tenant.id,
        name: 'Hassan Benali',
        phone: '+212 661 12 34 56',
        licenseNumber: 'EC-118204',
        licenseExpiry: new Date(now + 20 * DAY),
      },
      {
        tenantId: tenant.id,
        name: 'Youssef Amrani',
        phone: '+212 662 78 90 12',
        licenseNumber: 'EC-093317',
        licenseExpiry: new Date(now + 400 * DAY),
      },
    ],
  });

  console.log(`Seeded "${tenant.name}". Sign in with ${email} / ${password}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
