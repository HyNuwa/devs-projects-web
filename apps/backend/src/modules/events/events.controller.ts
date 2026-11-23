import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Request,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { Public } from '../../common/decorators/public.decorator';
import { RequiresActiveAccount } from '../moderation/active-account.guard';
import { CreateEventDto } from './dto/create-event.dto';
import { ListEventsQueryDto } from './dto/list-events-query.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { EventListingService } from './event-listing.service';
import { EventUploadInterceptor } from './event-upload.interceptor';
import { EventsService } from './events.service';
import {
  OptionalSessionGuard,
  type SessionUser,
} from './optional-session.guard';

@ApiTags('Events')
@ApiBearerAuth()
@Controller('events')
export class EventsController {
  constructor(
    private readonly events: EventsService,
    private readonly listing: EventListingService,
  ) {}

  @Get()
  @Public()
  @UseGuards(OptionalSessionGuard)
  @ApiOperation({
    summary: 'Listado de eventos',
    description:
      'Una entrada por cada fecha próxima de cada evento público: primero las de tus facultades, después por inicio, de a 20. Seguí `nextCursor` para la página siguiente.',
  })
  @ApiResponse({ status: 200, description: '`{ items, nextCursor }`' })
  @ApiResponse({
    status: 400,
    description:
      'Filtro, facultad o cursor inválidos, o Mi facultad sin facultad',
  })
  @ApiResponse({
    status: 401,
    description: 'Guardados o «Me interesan» sin sesión',
  })
  list(
    @Request() req: { user?: SessionUser | null },
    @Query() query: ListEventsQueryDto,
  ) {
    return this.listing.list(req.user ?? null, query);
  }

  @Post()
  @RequiresActiveAccount()
  @UseInterceptors(EventUploadInterceptor)
  @ApiConsumes('application/json', 'multipart/form-data')
  @ApiOperation({
    summary: 'Publicar un evento',
    description:
      'JSON sin imágenes, o multipart con el evento en JSON en la parte `payload` y hasta 3 partes `images` (JPG, PNG o WebP de hasta 5 MB), en orden; la primera es la portada.',
  })
  @ApiResponse({ status: 201, description: 'Evento creado' })
  @ApiResponse({ status: 413, description: 'Una imagen pesa más de 5 MB' })
  create(
    @Request() req: { user: { id: string } },
    @Body() dto: CreateEventDto,
    @UploadedFiles() images: Express.Multer.File[] | undefined,
  ) {
    return this.events.create(req.user.id, dto, images ?? []);
  }

  @Patch(':id')
  @RequiresActiveAccount()
  @UseInterceptors(EventUploadInterceptor)
  @ApiConsumes('application/json', 'multipart/form-data')
  @ApiOperation({
    summary: 'Editar mi evento',
    description:
      'El mismo cuerpo que al publicar, y reemplaza todos los campos. Las partes `images` reemplazan todas las imágenes, en orden; sin ellas se mantienen, y `removeImages: true` las quita.',
  })
  @ApiResponse({ status: 200, description: 'Evento editado' })
  @ApiResponse({ status: 403, description: 'Solo el autor edita el evento' })
  @ApiResponse({ status: 404, description: 'Evento no encontrado' })
  @ApiResponse({
    status: 409,
    description: 'Duplicado, o evento retirado o rechazado',
  })
  update(
    @Request() req: { user: { id: string } },
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateEventDto,
    @UploadedFiles() images: Express.Multer.File[] | undefined,
  ) {
    return this.events.update(req.user.id, id, dto, images ?? []);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Eliminar mi evento' })
  @ApiResponse({ status: 204, description: 'Evento eliminado' })
  @ApiResponse({ status: 403, description: 'Solo el autor elimina el evento' })
  @ApiResponse({ status: 404, description: 'Evento no encontrado' })
  async remove(
    @Request() req: { user: { id: string } },
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.events.remove(req.user.id, id);
  }
}
