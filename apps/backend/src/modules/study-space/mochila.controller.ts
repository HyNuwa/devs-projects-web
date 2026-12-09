import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Post,
  Query,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { FollowedSubjectsQueryDto } from '../subjects/dto/followed-subjects-query.dto';
import { MochilaService } from './mochila.service';

@ApiTags('Mochila')
@ApiBearerAuth()
@Controller('me/mochila')
export class MochilaController {
  constructor(private readonly mochila: MochilaService) {}
  @Get('news')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    summary: 'Read my derived subject news without marking subjects visited',
  })
  news(
    @Request() req: { user: { id: string } },
    @Query() query: FollowedSubjectsQueryDto,
  ) {
    return this.mochila.news(req.user.id, query);
  }
  @Post('visit')
  @HttpCode(200)
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    summary:
      'Record my private Mochila visit and return positive contribution impact',
  })
  visit(
    @Request() req: { user: { id: string } },
    @Body() body: Record<string, unknown>,
    @Query() query: Record<string, unknown>,
  ) {
    if (Object.keys(body ?? {}).length || Object.keys(query ?? {}).length) {
      throw new BadRequestException(
        'La visita no acepta filtros ni otra cuenta.',
      );
    }
    return this.mochila.visit(req.user.id);
  }
}
