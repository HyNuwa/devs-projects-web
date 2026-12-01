import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString, IsUUID, Length } from 'class-validator';

import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { OrganizationStatus } from '../../generated/prisma';
import { Role } from '../auth/dto/auth-response.dto';
import { RequiresActiveAccount } from '../moderation/active-account.guard';
import { ScopeFilterQueryDto } from '../moderation/dto/scope-filter.dto';
import type { Actor } from '../moderation/sanctions.service';
import { RateLimit, RateLimitGuard } from '../rate-limit/rate-limit.guard';
import { OrganizersService } from './organizers.service';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

class RequestOrganizationDto {
  @Transform(trim)
  @IsString()
  @Length(2, 120)
  name: string;

  @IsUUID()
  facultyId: string;

  @Transform(trim)
  @IsString()
  @Length(3, 320)
  contact: string;
}

class MemberDto {
  @Transform(trim)
  @IsString()
  @Length(1, 40)
  username: string;
}

class DecisionDto {
  @Transform(trim)
  @IsString()
  @Length(1, 1000)
  reason: string;
}

class StaffQueryDto extends ScopeFilterQueryDto {
  @IsOptional()
  @IsEnum(OrganizationStatus)
  status?: OrganizationStatus;
}

type SignedRequest = { user: Actor };

@Controller('organizations')
export class OrganizersController {
  constructor(private readonly organizers: OrganizersService) {}

  @Post()
  @RequiresActiveAccount()
  @RateLimit('communityWrite')
  @UseGuards(RateLimitGuard)
  create(@Request() req: SignedRequest, @Body() body: RequestOrganizationDto) {
    return this.organizers.create(req.user.id, body);
  }

  @Get('mine')
  mine(@Request() req: SignedRequest) {
    return this.organizers.mine(req.user.id);
  }

  @Get('eligible')
  eligible(@Request() req: SignedRequest) {
    return this.organizers.eligible(req.user.id);
  }

  @Put(':id/members')
  @RequiresActiveAccount()
  add(
    @Request() req: SignedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: MemberDto,
  ) {
    return this.organizers.addMember(id, req.user.id, body.username);
  }

  @Delete(':id/members/:userId')
  @RequiresActiveAccount()
  @HttpCode(204)
  remove(
    @Request() req: SignedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
  ) {
    return this.organizers.removeMember(id, req.user.id, userId);
  }
}

@Controller('moderation/organizations')
@UseGuards(RolesGuard)
@Roles(Role.MODERATOR, Role.ADMIN, Role.SUPERADMIN)
export class StaffOrganizersController {
  constructor(private readonly organizers: OrganizersService) {}

  @Get()
  list(@Request() req: SignedRequest, @Query() query: StaffQueryDto) {
    return this.organizers.staff(req.user, query);
  }

  @Post(':id/approve')
  @Roles(Role.ADMIN, Role.SUPERADMIN)
  approve(
    @Request() req: SignedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: DecisionDto,
  ) {
    return this.organizers.decide(id, req.user.id, 'approve', body.reason);
  }

  @Post(':id/reject')
  @Roles(Role.ADMIN, Role.SUPERADMIN)
  reject(
    @Request() req: SignedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: DecisionDto,
  ) {
    return this.organizers.decide(id, req.user.id, 'reject', body.reason);
  }

  @Post(':id/revoke')
  @Roles(Role.ADMIN, Role.SUPERADMIN)
  revoke(
    @Request() req: SignedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: DecisionDto,
  ) {
    return this.organizers.decide(id, req.user.id, 'revoke', body.reason);
  }

  @Post(':id/members/:userId/remove')
  remove(
    @Request() req: SignedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() body: DecisionDto,
  ) {
    return this.organizers.staffRemove(id, req.user, userId, body.reason);
  }
}
