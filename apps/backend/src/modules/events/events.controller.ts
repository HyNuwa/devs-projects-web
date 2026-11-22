import { Body, Controller, Post, Request } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { RequiresActiveAccount } from '../moderation/active-account.guard';
import { CreateEventDto } from './dto/create-event.dto';
import { EventsService } from './events.service';

@ApiTags('Events')
@ApiBearerAuth()
@Controller('events')
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Post()
  @RequiresActiveAccount()
  @ApiOperation({ summary: 'Publicar un evento' })
  @ApiResponse({ status: 201, description: 'Evento creado' })
  create(
    @Request() req: { user: { id: string } },
    @Body() dto: CreateEventDto,
  ) {
    return this.events.create(req.user.id, dto);
  }
}
