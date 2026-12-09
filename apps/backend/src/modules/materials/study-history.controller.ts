import {
  BadRequestException,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { StudyHistoryService } from './study-history.service';

type SessionRequest = { user: { id: string } };

@ApiTags('Materials')
@ApiBearerAuth()
@Controller('materials')
export class MaterialStudyViewController {
  constructor(private readonly history: StudyHistoryService) {}

  @Post(':id/study-view')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Registrar una apertura en mi historial privado de estudio',
  })
  record(
    @Request() req: SessionRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.history.record(req.user.id, id);
  }
}

@ApiTags('Materials')
@ApiBearerAuth()
@Controller('me/study-history')
export class StudyHistoryController {
  constructor(private readonly history: StudyHistoryService) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    summary:
      'Mis tres últimos materiales disponibles para continuar estudiando',
  })
  list(
    @Request() req: SessionRequest,
    @Query() query: Record<string, unknown>,
  ) {
    if (Object.keys(query).length)
      throw new BadRequestException(
        'El historial usa solo la cuenta de la sesión y no acepta filtros',
      );
    return this.history.list(req.user.id);
  }
}
