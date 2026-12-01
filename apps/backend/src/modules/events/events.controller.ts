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
  Put,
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
import { RateLimit, RateLimitGuard } from '../rate-limit/rate-limit.guard';
import { CreateEventDto } from './dto/create-event.dto';
import { EventFichaQueryDto } from './dto/event-ficha-query.dto';
import {
  ListEventsQueryDto,
  MonthEventsQueryDto,
  ViewerFacultyQueryDto,
} from './dto/list-events-query.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { EventFichaService } from './event-ficha.service';
import { EventListingService } from './event-listing.service';
import { EventMarksService } from './event-marks.service';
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
    private readonly fichas: EventFichaService,
    private readonly marks: EventMarksService,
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

  // Fixed paths stay above any `:id` route so they never read as an id.
  @Get('featured')
  @Public()
  @UseGuards(OptionalSessionGuard)
  @ApiOperation({
    summary: 'Destacado',
    description:
      'El evento público con más «Me interesa» entre los que tienen una fecha que empieza en los próximos 7 días; los empates van a la fecha más temprana. Devuelve la entrada de esa fecha, o `null` si no hay ninguno.',
  })
  @ApiResponse({ status: 200, description: '`{ featured }`' })
  @ApiResponse({ status: 400, description: 'Facultad inválida' })
  featured(
    @Request() req: { user?: SessionUser | null },
    @Query() query: ViewerFacultyQueryDto,
  ) {
    return this.listing.featured(req.user ?? null, query);
  }

  @Get('month')
  @Public()
  @UseGuards(OptionalSessionGuard)
  @ApiOperation({
    summary: 'Calendario del mes',
    description:
      'Las fechas de eventos públicos que empiezan en un mes del calendario de Jujuy, también las que ya pasaron, con los filtros del listado. Solo los días con fechas, en orden, cada uno con todas sus fechas por inicio. Hasta 1000 fechas, las primeras por inicio; si el mes tiene más, `truncated` es `true`.',
  })
  @ApiResponse({
    status: 200,
    description: '`{ month, days: [{ date, entries }], truncated }`',
  })
  @ApiResponse({
    status: 400,
    description: 'Mes, filtro o facultad inválidos, o Mi facultad sin facultad',
  })
  @ApiResponse({
    status: 401,
    description: 'Guardados o «Me interesan» sin sesión',
  })
  month(
    @Request() req: { user?: SessionUser | null },
    @Query() query: MonthEventsQueryDto,
  ) {
    return this.listing.month(req.user ?? null, query);
  }

  @Get(':id')
  @Public()
  @UseGuards(OptionalSessionGuard)
  @ApiOperation({
    summary: 'Ficha de un evento',
    description:
      'Un evento público, para cualquiera; uno que no es público, solo para su autor. `selectedDate` es la fecha `date` si es una fecha próxima del evento, si no la próxima; `otherDates`, las demás fechas próximas. Sin fechas próximas, `isPast` y `lastDate`. Solo el autor recibe `status` y `reviewReason`.',
  })
  @ApiResponse({ status: 200, description: 'La ficha' })
  @ApiResponse({ status: 400, description: 'Id inválido' })
  @ApiResponse({ status: 404, description: 'Evento no encontrado' })
  ficha(
    @Request() req: { user?: SessionUser | null },
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: EventFichaQueryDto,
  ) {
    return this.fichas.ficha(req.user ?? null, id, query.date);
  }

  @Get(':id/edit')
  @ApiOperation({
    summary: 'Mi evento, para editarlo',
    description:
      'Todos los campos editables con los nombres que usa publicar, todas las fechas (también las que ya empezaron) por inicio, las imágenes por posición, `status` y `reviewReason`. Solo para el autor.',
  })
  @ApiResponse({ status: 200, description: 'El evento' })
  @ApiResponse({ status: 400, description: 'Id inválido' })
  @ApiResponse({ status: 403, description: 'Solo el autor edita el evento' })
  @ApiResponse({ status: 404, description: 'Evento no encontrado' })
  editable(
    @Request() req: { user: { id: string } },
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.events.editable(req.user.id, id);
  }

  @Post()
  @RequiresActiveAccount()
  @RateLimit('communityWrite')
  @UseGuards(RateLimitGuard)
  @UseInterceptors(EventUploadInterceptor)
  @ApiConsumes('application/json', 'multipart/form-data')
  @ApiOperation({
    summary: 'Publicar un evento',
    description:
      'JSON sin imágenes, o multipart con el evento en JSON en la parte `payload` y hasta 3 partes `images` (JPG, PNG o WebP de hasta 5 MB), en orden; la primera es la portada.',
  })
  @ApiResponse({ status: 201, description: 'Evento creado' })
  @ApiResponse({ status: 413, description: 'Una imagen pesa más de 5 MB' })
  @ApiResponse({
    status: 429,
    description: 'Límite diario o demasiados intentos',
  })
  create(
    @Request() req: { user: { id: string } },
    @Body() dto: CreateEventDto,
    @UploadedFiles() images: Express.Multer.File[] | undefined,
  ) {
    return this.events.create(req.user.id, dto, images ?? []);
  }

  @Patch(':id')
  @RequiresActiveAccount()
  @RateLimit('communityWrite')
  @UseGuards(RateLimitGuard)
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
  @ApiResponse({ status: 429, description: 'Demasiados intentos' })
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

  @Put(':id/interest')
  @RequiresActiveAccount()
  @ApiOperation({
    summary: 'Marcar «Me interesa»',
    description:
      'Idempotente: marcar de nuevo no cambia nada. Devuelve tu marca y la cantidad de interesados, nunca quiénes son.',
  })
  @ApiResponse({ status: 200, description: '`{ interested, interestCount }`' })
  @ApiResponse({
    status: 403,
    description:
      '`OWN_EVENT`: es tu evento; o la cuenta está silenciada o suspendida',
  })
  @ApiResponse({ status: 404, description: 'Evento no encontrado' })
  @ApiResponse({
    status: 409,
    description: '`EVENT_PAST`: todas sus fechas ya pasaron',
  })
  mark(
    @Request() req: { user: { id: string } },
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.marks.mark(req.user.id, id);
  }

  @Delete(':id/interest')
  @RequiresActiveAccount()
  @ApiOperation({
    summary: 'Quitar «Me interesa»',
    description: 'Idempotente, también en un evento que ya pasó.',
  })
  @ApiResponse({ status: 200, description: '`{ interested, interestCount }`' })
  @ApiResponse({
    status: 403,
    description: 'La cuenta está silenciada o suspendida',
  })
  @ApiResponse({ status: 404, description: 'Evento no encontrado' })
  unmark(
    @Request() req: { user: { id: string } },
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.marks.unmark(req.user.id, id);
  }

  @Put(':id/organizer-follow')
  followOrganizer(
    @Request() req: { user: { id: string } },
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.fichas.follow(req.user.id, id, true);
  }

  @Delete(':id/organizer-follow')
  unfollowOrganizer(
    @Request() req: { user: { id: string } },
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.fichas.follow(req.user.id, id, false);
  }

  @Put(':id/save')
  @ApiOperation({
    summary: 'Guardar un evento',
    description:
      'Idempotente y privado: aparece en tus Guardados y no cambia «Me interesa».',
  })
  @ApiResponse({ status: 200, description: '`{ saved }`' })
  @ApiResponse({ status: 404, description: 'Evento no encontrado' })
  save(
    @Request() req: { user: { id: string } },
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.marks.save(req.user.id, id);
  }

  @Delete(':id/save')
  @ApiOperation({ summary: 'Quitar de Guardados', description: 'Idempotente.' })
  @ApiResponse({ status: 200, description: '`{ saved }`' })
  @ApiResponse({ status: 404, description: 'Evento no encontrado' })
  unsave(
    @Request() req: { user: { id: string } },
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.marks.unsave(req.user.id, id);
  }
}
