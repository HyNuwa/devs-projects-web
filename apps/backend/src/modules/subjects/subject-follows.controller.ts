import {
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Request,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { FollowedSubjectsQueryDto } from './dto/followed-subjects-query.dto';
import { SubjectFollowsService } from './subject-follows.service';

type SessionRequest = { user: { id: string } };

@ApiTags('Subjects')
@ApiBearerAuth()
@Controller('subjects')
export class SubjectFollowsController {
  constructor(private readonly follows: SubjectFollowsService) {}

  @Put(':id/follow')
  @ApiOperation({ summary: 'Seguir una materia en mi Mochila privada' })
  @ApiResponse({ status: 200, description: 'Estado personal de seguimiento' })
  follow(
    @Request() req: SessionRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.follows.follow(req.user.id, id);
  }

  @Delete(':id/follow')
  @ApiOperation({ summary: 'Dejar de seguir una materia, solo para mi cuenta' })
  unfollow(
    @Request() req: SessionRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.follows.unfollow(req.user.id, id);
  }

  @Post(':id/study-view')
  @HttpCode(200)
  @ApiOperation({
    summary:
      'Registrar mi visita privada sin seguir automáticamente la materia',
  })
  view(@Request() req: SessionRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.follows.view(req.user.id, id);
  }
}

@ApiTags('Subjects')
@ApiBearerAuth()
@Controller('me/followed-subjects')
export class FollowedSubjectsController {
  constructor(private readonly follows: SubjectFollowsService) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Mis materias seguidas, con paginación privada' })
  @ApiResponse({ status: 200, description: 'Página privada con data y meta' })
  list(
    @Request() req: SessionRequest,
    @Query() query: FollowedSubjectsQueryDto,
  ) {
    return this.follows.list(req.user.id, query);
  }
}
