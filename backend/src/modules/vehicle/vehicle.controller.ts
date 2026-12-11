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
import { UserRole, VehicleStatus } from '@prisma/client';
import { CurrentTenant } from '../../common/decorators/current-tenant.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { UpdateVehicleDto } from './dto/update-vehicle.dto';
import { VehicleService } from './vehicle.service';

@Controller('vehicles')
@UseGuards(JwtAuthGuard, RolesGuard)
export class VehicleController {
  constructor(private readonly vehicleService: VehicleService) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @HttpCode(HttpStatus.CREATED)
  createVehicle(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateVehicleDto,
  ) {
    return this.vehicleService.createVehicle(tenantId, user.userId, dto);
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.DRIVER)
  listVehicles(
    @CurrentTenant() tenantId: string,
    @Query('status', new ParseEnumPipe(VehicleStatus, { optional: true })) status?: VehicleStatus,
  ) {
    return this.vehicleService.listVehicles(tenantId, status);
  }

  @Get('export/csv')
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="vehicules.csv"')
  exportCsv(@CurrentTenant() tenantId: string) {
    return this.vehicleService.exportVehiclesCsv(tenantId);
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.DRIVER)
  getVehicle(@CurrentTenant() tenantId: string, @Param('id', ParseUUIDPipe) vehicleId: string) {
    return this.vehicleService.getVehicleById(tenantId, vehicleId);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  updateVehicle(
    @CurrentTenant() tenantId: string,
    @Param('id', ParseUUIDPipe) vehicleId: string,
    @Body() dto: UpdateVehicleDto,
  ) {
    return this.vehicleService.updateVehicle(tenantId, vehicleId, dto);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  deleteVehicle(@CurrentTenant() tenantId: string, @Param('id', ParseUUIDPipe) vehicleId: string) {
    return this.vehicleService.deleteVehicle(tenantId, vehicleId);
  }
}
