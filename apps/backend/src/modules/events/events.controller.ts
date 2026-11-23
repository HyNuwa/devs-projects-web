import {
  Body,
  Controller,
  Post,
  Request,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { RequiresActiveAccount } from '../moderation/active-account.guard';
import { CreateEventDto } from './dto/create-event.dto';
import { EventUploadInterceptor } from './event-upload.interceptor';
import { EventsService } from './events.service';

@ApiTags('Events')
@ApiBearerAuth()
@Controller('events')
export class EventsController {
  constructor(private readonly events: EventsService) {}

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
}
