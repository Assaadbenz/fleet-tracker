import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/prisma/prisma.service';

const API = '/api/v1';

describe('Fleet API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let token: string;
  const auth = () => ({ Authorization: `Bearer ${token}` });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  // ---------------------------------------------------------------------------
  describe('first-run setup and login', () => {
    it('reports that setup is needed on an empty database', async () => {
      const res = await request(app.getHttpServer()).get(`${API}/auth/setup-status`).expect(200);
      expect(res.body).toEqual({ needsSetup: true });
    });

    it('creates the owner account', async () => {
      const res = await request(app.getHttpServer())
        .post(`${API}/auth/register`)
        .send({ companyName: 'Transports Test', email: 'Owner@Example.com ', password: 'correct-horse-1' })
        .expect(201);
      expect(res.body.user.email).toBe('owner@example.com');
      expect(res.body.accessToken).toEqual(expect.any(String));
      token = res.body.accessToken;
    });

    it('closes registration once an owner exists', async () => {
      await request(app.getHttpServer())
        .post(`${API}/auth/register`)
        .send({ companyName: 'Intruder', email: 'x@example.com', password: 'another-pass-1' })
        .expect(403);
      const res = await request(app.getHttpServer()).get(`${API}/auth/setup-status`).expect(200);
      expect(res.body).toEqual({ needsSetup: false });
    });

    it('rejects a wrong password and unknown email with the same error', async () => {
      const a = await request(app.getHttpServer())
        .post(`${API}/auth/login`)
        .send({ email: 'owner@example.com', password: 'wrong-password' })
        .expect(401);
      const b = await request(app.getHttpServer())
        .post(`${API}/auth/login`)
        .send({ email: 'nobody@example.com', password: 'wrong-password' })
        .expect(401);
      expect(a.body.message).toBe(b.body.message);
    });

    it('logs in with the right password', async () => {
      const res = await request(app.getHttpServer())
        .post(`${API}/auth/login`)
        .send({ email: 'owner@example.com', password: 'correct-horse-1' })
        .expect(200);
      token = res.body.accessToken;
    });

    it('rejects requests without a token', async () => {
      await request(app.getHttpServer()).get(`${API}/vehicles`).expect(401);
      await request(app.getHttpServer()).get(`${API}/vehicles`).set({ Authorization: 'Bearer junk' }).expect(401);
    });
  });

  // ---------------------------------------------------------------------------
  describe('vehicles', () => {
    let vehicleId: string;

    it('creates a vehicle and normalises plate and VIN', async () => {
      const res = await request(app.getHttpServer())
        .post(`${API}/vehicles`)
        .set(auth())
        .send({
          plateNumber: ' 12345-a-6 ',
          vin: 'vin0001',
          make: 'Volvo',
          model: 'FH',
          year: 2020,
          currentMileage: 100_000,
        })
        .expect(201);
      expect(res.body).toMatchObject({ plateNumber: '12345-A-6', vin: 'VIN0001', status: 'ACTIVE' });
      vehicleId = res.body.id;
    });

    it('returns 409 for a duplicate plate', async () => {
      const res = await request(app.getHttpServer())
        .post(`${API}/vehicles`)
        .set(auth())
        .send({ plateNumber: '12345-A-6', vin: 'OTHER', make: 'DAF', model: 'XF', year: 2021 })
        .expect(409);
      expect(res.body.message).toMatch(/immatriculation/);
    });

    it('rejects unknown fields and bad values', async () => {
      await request(app.getHttpServer())
        .post(`${API}/vehicles`)
        .set(auth())
        .send({ plateNumber: 'A', vin: 'B', make: 'C', model: 'D', year: 2020, isAdmin: true })
        .expect(400);
      await request(app.getHttpServer())
        .post(`${API}/vehicles`)
        .set(auth())
        .send({ plateNumber: 'A', vin: 'B', make: 'C', model: 'D', year: 1800 })
        .expect(400);
    });

    it('returns 400 for a malformed id and 404 for an unknown one', async () => {
      await request(app.getHttpServer()).get(`${API}/vehicles/not-a-uuid`).set(auth()).expect(400);
      await request(app.getHttpServer())
        .get(`${API}/vehicles/7d6f2c3e-1111-4a2b-9c3d-123456789abc`)
        .set(auth())
        .expect(404);
    });

    it('does not allow setting MAINTENANCE by hand', async () => {
      await request(app.getHttpServer())
        .patch(`${API}/vehicles/${vehicleId}`)
        .set(auth())
        .send({ status: 'MAINTENANCE' })
        .expect(400);
    });

    it('lists vehicles with their next service', async () => {
      const res = await request(app.getHttpServer()).get(`${API}/vehicles`).set(auth()).expect(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0]).toMatchObject({ id: vehicleId, nextService: null, openWorkOrders: 0 });
    });
  });

  // ---------------------------------------------------------------------------
  describe('maintenance cycle', () => {
    let vehicleId: string;
    let scheduleId: string;
    let workOrderId: string;

    beforeAll(async () => {
      const res = await request(app.getHttpServer())
        .post(`${API}/vehicles`)
        .set(auth())
        .send({ plateNumber: '200-B-1', vin: 'VIN0002', make: 'DAF', model: 'XF', year: 2022, currentMileage: 50_000 })
        .expect(201);
      vehicleId = res.body.id;
    });

    it('requires at least one interval', async () => {
      await request(app.getHttpServer())
        .post(`${API}/maintenance/schedules`)
        .set(auth())
        .send({ vehicleId, serviceName: 'Vidange' })
        .expect(400);
    });

    it('creates a schedule due 10 000 km after the last service', async () => {
      const res = await request(app.getHttpServer())
        .post(`${API}/maintenance/schedules`)
        .set(auth())
        .send({ vehicleId, serviceName: 'Vidange', intervalKm: 10_000 })
        .expect(201);
      expect(res.body.nextDueMileage).toBe(60_000);
      scheduleId = res.body.id;
    });

    it('marks the schedule DUE_SOON within 1000 km', async () => {
      await request(app.getHttpServer())
        .post(`${API}/maintenance/mileage`)
        .set(auth())
        .send({ vehicleId, mileage: 59_200 })
        .expect(201);
      const res = await request(app.getHttpServer()).get(`${API}/maintenance/upcoming`).set(auth()).expect(200);
      const item = res.body.find((s: { id: string }) => s.id === scheduleId);
      expect(item.status).toMatchObject({ state: 'DUE_SOON', remainingKm: 800 });
    });

    it('rejects a mileage lower than the last reading', async () => {
      await request(app.getHttpServer())
        .post(`${API}/maintenance/mileage`)
        .set(auth())
        .send({ vehicleId, mileage: 10 })
        .expect(400);
    });

    it('opens exactly one work order and sets MAINTENANCE when the threshold is passed', async () => {
      const first = await request(app.getHttpServer())
        .post(`${API}/maintenance/mileage`)
        .set(auth())
        .send({ vehicleId, mileage: 60_100 })
        .expect(201);
      expect(first.body.triggeredWorkOrders).toHaveLength(1);
      expect(first.body.vehicle.status).toBe('MAINTENANCE');
      workOrderId = first.body.triggeredWorkOrders[0].id;

      // A further reading must not create a duplicate.
      const second = await request(app.getHttpServer())
        .post(`${API}/maintenance/mileage`)
        .set(auth())
        .send({ vehicleId, mileage: 60_500 })
        .expect(201);
      expect(second.body.triggeredWorkOrders).toHaveLength(0);
    });

    it('completing the work order restarts the schedule and frees the vehicle', async () => {
      const res = await request(app.getHttpServer())
        .patch(`${API}/maintenance/work-orders/${workOrderId}`)
        .set(auth())
        .send({ status: 'COMPLETED', cost: 1450.5 })
        .expect(200);
      expect(res.body.performedAt).toEqual(expect.any(String));
      expect(Number(res.body.cost)).toBe(1450.5);

      const schedule = await prisma.maintenanceSchedule.findUniqueOrThrow({ where: { id: scheduleId } });
      expect(schedule.lastServiceMileage).toBe(60_500);
      expect(schedule.nextDueMileage).toBe(70_500);

      const vehicle = await request(app.getHttpServer()).get(`${API}/vehicles/${vehicleId}`).set(auth()).expect(200);
      expect(vehicle.body.status).toBe('ACTIVE');
      expect(vehicle.body.totalMaintenanceCost).toBe(1450.5);
    });

    it('completing twice does not move the schedule again', async () => {
      await request(app.getHttpServer())
        .patch(`${API}/maintenance/work-orders/${workOrderId}`)
        .set(auth())
        .send({ status: 'COMPLETED' })
        .expect(200);
      const schedule = await prisma.maintenanceSchedule.findUniqueOrThrow({ where: { id: scheduleId } });
      expect(schedule.nextDueMileage).toBe(70_500);
    });

    it('a manual work order sets MAINTENANCE and deleting it restores ACTIVE', async () => {
      const wo = await request(app.getHttpServer())
        .post(`${API}/maintenance/work-orders`)
        .set(auth())
        .send({ vehicleId, title: 'Rétroviseur cassé', cost: 300 })
        .expect(201);
      expect(wo.body.status).toBe('PENDING');
      let v = await request(app.getHttpServer()).get(`${API}/vehicles/${vehicleId}`).set(auth());
      expect(v.body.status).toBe('MAINTENANCE');

      await request(app.getHttpServer()).delete(`${API}/maintenance/work-orders/${wo.body.id}`).set(auth()).expect(200);
      v = await request(app.getHttpServer()).get(`${API}/vehicles/${vehicleId}`).set(auth());
      expect(v.body.status).toBe('ACTIVE');
    });

    it('an INACTIVE vehicle stays INACTIVE and gets no automatic work orders', async () => {
      await request(app.getHttpServer())
        .patch(`${API}/vehicles/${vehicleId}`)
        .set(auth())
        .send({ status: 'INACTIVE' })
        .expect(200);
      const res = await request(app.getHttpServer())
        .post(`${API}/maintenance/mileage`)
        .set(auth())
        .send({ vehicleId, mileage: 90_000 })
        .expect(201);
      expect(res.body.triggeredWorkOrders).toHaveLength(0);
      expect(res.body.vehicle.status).toBe('INACTIVE');

      // Re-activating runs the check on the next odometer change.
      await request(app.getHttpServer()).patch(`${API}/vehicles/${vehicleId}`).set(auth()).send({ status: 'ACTIVE' });
      const after = await request(app.getHttpServer())
        .post(`${API}/maintenance/mileage`)
        .set(auth())
        .send({ vehicleId, mileage: 90_001 })
        .expect(201);
      expect(after.body.triggeredWorkOrders).toHaveLength(1);
    });

    it('a schedule entered with an old service date is due immediately', async () => {
      const res = await request(app.getHttpServer())
        .post(`${API}/maintenance/schedules`)
        .set(auth())
        .send({ vehicleId, serviceName: 'Visite technique', intervalMonths: 6, lastServiceDate: '2020-01-01' })
        .expect(201);
      const wos = await prisma.workOrder.findMany({ where: { scheduleId: res.body.id } });
      expect(wos).toHaveLength(1);
    });

    it('deleting a schedule keeps its work order history', async () => {
      const count = await prisma.workOrder.count({ where: { scheduleId } });
      expect(count).toBeGreaterThan(0);
      await request(app.getHttpServer()).delete(`${API}/maintenance/schedules/${scheduleId}`).set(auth()).expect(200);
      const orphaned = await prisma.workOrder.count({ where: { vehicleId, scheduleId: null, title: 'Vidange' } });
      expect(orphaned).toBe(count);
    });

    it('exports work orders as CSV', async () => {
      const res = await request(app.getHttpServer())
        .get(`${API}/maintenance/work-orders/export/csv`)
        .set(auth())
        .expect(200);
      expect(res.headers['content-type']).toMatch(/text\/csv/);
      expect(res.text.startsWith('﻿Vehicule,')).toBe(true);
    });
  });

  // ---------------------------------------------------------------------------
  describe('fuel', () => {
    let vehicleId: string;

    beforeAll(async () => {
      const v = await request(app.getHttpServer())
        .post(`${API}/vehicles`)
        .set(auth())
        .send({ plateNumber: '300-C-2', vin: 'VIN0003', make: 'MAN', model: 'TGX', year: 2023, currentMileage: 0 })
        .expect(201);
      vehicleId = v.body.id;
      await request(app.getHttpServer())
        .post(`${API}/maintenance/schedules`)
        .set(auth())
        .send({ vehicleId, serviceName: 'Graissage', intervalKm: 1500 })
        .expect(201);
    });

    it('logs fills, advances the odometer and computes L/100 km', async () => {
      await request(app.getHttpServer())
        .post(`${API}/fuel`)
        .set(auth())
        .send({ vehicleId, liters: 400, totalCost: 4960, odometer: 0 })
        .expect(201);
      await request(app.getHttpServer())
        .post(`${API}/fuel`)
        .set(auth())
        .send({ vehicleId, liters: 320, totalCost: 3968, odometer: 1000, stationName: 'Afriquia' })
        .expect(201);

      const v = await request(app.getHttpServer()).get(`${API}/vehicles/${vehicleId}`).set(auth()).expect(200);
      expect(v.body.currentMileage).toBe(1000);
      expect(v.body.fuelEconomy.litersPer100Km).toBe(32);
    });

    it('opens a work order when a fill-up passes a service threshold', async () => {
      await request(app.getHttpServer())
        .post(`${API}/fuel`)
        .set(auth())
        .send({ vehicleId, liters: 200, totalCost: 2480, odometer: 1600 })
        .expect(201);
      const open = await prisma.workOrder.count({ where: { vehicleId, status: 'PENDING' } });
      expect(open).toBe(1);
    });

    it('needs a date to enter an older receipt with a lower odometer', async () => {
      await request(app.getHttpServer())
        .post(`${API}/fuel`)
        .set(auth())
        .send({ vehicleId, liters: 50, totalCost: 600, odometer: 500 })
        .expect(400);
      await request(app.getHttpServer())
        .post(`${API}/fuel`)
        .set(auth())
        .send({ vehicleId, liters: 50, totalCost: 600, odometer: 500, fullTank: false, recordedAt: '2026-01-01' })
        .expect(201);
      const v = await prisma.vehicle.findUniqueOrThrow({ where: { id: vehicleId } });
      expect(v.currentMileage).toBe(1600);
    });

    it('returns a fleet summary with per-vehicle consumption', async () => {
      const res = await request(app.getHttpServer()).get(`${API}/fuel/summary`).set(auth()).expect(200);
      expect(res.body.totalRefills).toBe(4);
      expect(res.body.perVehicle[0].vehicle.id).toBe(vehicleId);
    });
  });

  // ---------------------------------------------------------------------------
  describe('drivers', () => {
    it('creates, assigns, clears and deletes a driver', async () => {
      const vehicles = await request(app.getHttpServer()).get(`${API}/vehicles`).set(auth());
      const created = await request(app.getHttpServer())
        .post(`${API}/drivers`)
        .set(auth())
        .send({ name: '  Hassan  ', phone: '0661', vehicleId: vehicles.body[0].id, licenseExpiry: '2027-03-01' })
        .expect(201);
      expect(created.body).toMatchObject({ name: 'Hassan', vehicle: { id: vehicles.body[0].id } });

      const cleared = await request(app.getHttpServer())
        .patch(`${API}/drivers/${created.body.id}`)
        .set(auth())
        .send({ vehicleId: null, phone: '' })
        .expect(200);
      expect(cleared.body).toMatchObject({ vehicleId: null, phone: null, name: 'Hassan' });

      await request(app.getHttpServer()).delete(`${API}/drivers/${created.body.id}`).set(auth()).expect(200);
    });
  });

  // ---------------------------------------------------------------------------
  describe('analytics', () => {
    it('computes cost per km from km driven, not total odometer', async () => {
      const res = await request(app.getHttpServer()).get(`${API}/analytics/overview`).set(auth()).expect(200);
      const { kmDriven, totalOdometerKm } = res.body.fleet;
      expect(kmDriven).toBeGreaterThan(0);
      expect(kmDriven).toBeLessThan(totalOdometerKm);
      expect(res.body.costs.perKm).toBeCloseTo(res.body.costs.total / kmDriven, 2);
    });

    it('returns 12 months of costs, oldest first', async () => {
      const res = await request(app.getHttpServer()).get(`${API}/analytics/monthly`).set(auth()).expect(200);
      expect(res.body).toHaveLength(12);
      const current = new Date().toISOString().slice(0, 7);
      expect(res.body[11].month).toBe(current);
      expect(res.body[11].fuel).toBeGreaterThan(0);
    });
  });

  // ---------------------------------------------------------------------------
  describe('data isolation', () => {
    it('never exposes another account’s data', async () => {
      // A second account created directly in the database.
      const other = await prisma.tenant.create({ data: { name: 'Other' } });
      const otherVehicle = await prisma.vehicle.create({
        data: { tenantId: other.id, plateNumber: 'X-1', vin: 'X1', make: 'X', model: 'X', year: 2020 },
      });

      const list = await request(app.getHttpServer()).get(`${API}/vehicles`).set(auth()).expect(200);
      expect(list.body.find((v: { id: string }) => v.id === otherVehicle.id)).toBeUndefined();

      await request(app.getHttpServer()).get(`${API}/vehicles/${otherVehicle.id}`).set(auth()).expect(404);
      await request(app.getHttpServer()).delete(`${API}/vehicles/${otherVehicle.id}`).set(auth()).expect(404);
      await request(app.getHttpServer())
        .post(`${API}/maintenance/mileage`)
        .set(auth())
        .send({ vehicleId: otherVehicle.id, mileage: 1 })
        .expect(404);
      await request(app.getHttpServer())
        .post(`${API}/fuel`)
        .set(auth())
        .send({ vehicleId: otherVehicle.id, liters: 1, totalCost: 1, odometer: 1 })
        .expect(404);
      await request(app.getHttpServer())
        .post(`${API}/drivers`)
        .set(auth())
        .send({ name: 'Spy', vehicleId: otherVehicle.id })
        .expect(400);
    });
  });
});
