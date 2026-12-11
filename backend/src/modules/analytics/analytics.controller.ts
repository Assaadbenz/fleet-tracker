import { Controller, DefaultValuePipe, Get, ParseIntPipe, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { CurrentTenant } from '../../common/decorators/current-tenant.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AnalyticsService } from './analytics.service';

@Controller('analytics')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.MANAGER)
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('overview')
  getOverview(@CurrentTenant() tenantId: string) {
    return this.analyticsService.getOverview(tenantId);
  }

  @Get('monthly')
  getMonthly(
    @CurrentTenant() tenantId: string,
    @Query('months', new DefaultValuePipe(12), ParseIntPipe) months: number,
  ) {
    return this.analyticsService.getMonthlyCosts(tenantId, Math.min(Math.max(months, 1), 36));
  }

  @Get('by-vehicle')
  getByVehicle(@CurrentTenant() tenantId: string) {
    return this.analyticsService.getCostsByVehicle(tenantId);
  }
}
