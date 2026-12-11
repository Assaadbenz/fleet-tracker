import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { UserRole, WorkOrderStatus } from '@prisma/client';
import { CurrentTenant } from '../../common/decorators/current-tenant.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { DAILY_MAINTENANCE_JOB, MAINTENANCE_QUEUE } from './constants/maintenance.constants';
import { CreateMaintenanceScheduleDto } from './dto/create-maintenance-schedule.dto';
import { CreateWorkOrderDto } from './dto/create-work-order.dto';
import { SubmitMileageLogDto } from './dto/submit-mileage-log.dto';
import { UpdateMaintenanceScheduleDto } from './dto/update-maintenance-schedule.dto';
import { UpdateWorkOrderDto } from './dto/update-work-order.dto';
import { MaintenanceService } from './maintenance.service';

const MANAGERS = [UserRole.ADMIN, UserRole.MANAGER];
const EVERYONE = [UserRole.ADMIN, UserRole.MANAGER, UserRole.DRIVER];

@Controller('maintenance')
@UseGuards(JwtAuthGuard, RolesGuard)
export class MaintenanceController {
  constructor(
    private readonly maintenanceService: MaintenanceService,
    @InjectQueue(MAINTENANCE_QUEUE) private readonly maintenanceQueue: Queue,
  ) {}

  // Mileage ------------------------------------------------------------------

  @Post('mileage')
  @Roles(...EVERYONE)
  @HttpCode(HttpStatus.CREATED)
  submitMileage(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SubmitMileageLogDto,
  ) {
    return this.maintenanceService.submitMileageLog(tenantId, user.userId, dto);
  }

  @Get('mileage/:vehicleId')
  @Roles(...EVERYONE)
  getMileageLogs(@CurrentTenant() tenantId: string, @Param('vehicleId', ParseUUIDPipe) vehicleId: string) {
    return this.maintenanceService.getMileageLogsByVehicle(tenantId, vehicleId);
  }

  // Schedules ----------------------------------------------------------------

  @Get('upcoming')
  @Roles(...EVERYONE)
  getUpcoming(@CurrentTenant() tenantId: string) {
    return this.maintenanceService.getUpcoming(tenantId);
  }

  @Post('schedules')
  @Roles(...MANAGERS)
  @HttpCode(HttpStatus.CREATED)
  createSchedule(@CurrentTenant() tenantId: string, @Body() dto: CreateMaintenanceScheduleDto) {
    return this.maintenanceService.createSchedule(tenantId, dto);
  }

  @Get('schedules/:vehicleId')
  @Roles(...EVERYONE)
  getSchedules(@CurrentTenant() tenantId: string, @Param('vehicleId', ParseUUIDPipe) vehicleId: string) {
    return this.maintenanceService.getSchedulesByVehicle(tenantId, vehicleId);
  }

  @Patch('schedules/:id')
  @Roles(...MANAGERS)
  updateSchedule(
    @CurrentTenant() tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMaintenanceScheduleDto,
  ) {
    return this.maintenanceService.updateSchedule(tenantId, id, dto);
  }

  @Delete('schedules/:id')
  @Roles(...MANAGERS)
  deleteSchedule(@CurrentTenant() tenantId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.maintenanceService.deleteSchedule(tenantId, id);
  }

  // Work orders --------------------------------------------------------------

  @Get('work-orders')
  @Roles(...EVERYONE)
  getWorkOrders(
    @CurrentTenant() tenantId: string,
    @Query('status', new ParseEnumPipe(WorkOrderStatus, { optional: true })) status?: WorkOrderStatus,
    @Query('vehicleId', new ParseUUIDPipe({ optional: true })) vehicleId?: string,
  ) {
    return this.maintenanceService.getWorkOrders(tenantId, status, vehicleId);
  }

  @Get('work-orders/export/csv')
  @Roles(...MANAGERS)
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="interventions.csv"')
  exportWorkOrdersCsv(@CurrentTenant() tenantId: string) {
    return this.maintenanceService.exportWorkOrdersCsv(tenantId);
  }

  @Post('work-orders')
  @Roles(...MANAGERS)
  @HttpCode(HttpStatus.CREATED)
  createWorkOrder(@CurrentTenant() tenantId: string, @Body() dto: CreateWorkOrderDto) {
    return this.maintenanceService.createWorkOrder(tenantId, dto);
  }

  @Patch('work-orders/:id')
  @Roles(...MANAGERS)
  updateWorkOrder(
    @CurrentTenant() tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateWorkOrderDto,
  ) {
    return this.maintenanceService.updateWorkOrder(tenantId, id, dto);
  }

  @Delete('work-orders/:id')
  @Roles(...MANAGERS)
  deleteWorkOrder(@CurrentTenant() tenantId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.maintenanceService.deleteWorkOrder(tenantId, id);
  }

  // Background scan ----------------------------------------------------------

  @Post('trigger-scan')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.ACCEPTED)
  async triggerManualScan() {
    const job = await this.maintenanceQueue.add(
      DAILY_MAINTENANCE_JOB,
      { triggeredManually: true },
      { removeOnComplete: true, removeOnFail: 50 },
    );
    return { message: 'Scan queued', jobId: job.id };
  }
}
