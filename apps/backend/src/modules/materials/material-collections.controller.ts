import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  CollectionCandidatesQueryDto,
  CollectionNameDto,
} from './dto/material-collections.dto';
import { SavedMaterialsQueryDto } from './dto/saved-materials-query.dto';
import { MaterialCollectionsService } from './material-collections.service';

type SessionRequest = { user: { id: string } };

@ApiTags('Materials')
@ApiBearerAuth()
@Controller('me/collections')
export class MaterialCollectionsController {
  constructor(private readonly collections: MaterialCollectionsService) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  list(@Request() req: SessionRequest, @Query() query: SavedMaterialsQueryDto) {
    return this.collections.list(req.user.id, query);
  }

  @Post()
  create(@Request() req: SessionRequest, @Body() dto: CollectionNameDto) {
    return this.collections.create(req.user.id, dto.name);
  }

  @Get(':id/candidates')
  @Header('Cache-Control', 'private, no-store')
  candidates(
    @Request() req: SessionRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: CollectionCandidatesQueryDto,
  ) {
    return this.collections.candidates(req.user.id, id, query);
  }

  @Get(':id')
  @Header('Cache-Control', 'private, no-store')
  detail(
    @Request() req: SessionRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: SavedMaterialsQueryDto,
  ) {
    return this.collections.detail(req.user.id, id, query);
  }

  @Patch(':id')
  rename(
    @Request() req: SessionRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CollectionNameDto,
  ) {
    return this.collections.rename(req.user.id, id, dto.name);
  }

  @Delete(':id')
  delete(
    @Request() req: SessionRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.collections.delete(req.user.id, id);
  }

  @Put(':id/materials/:materialId')
  @HttpCode(200)
  add(
    @Request() req: SessionRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('materialId', ParseUUIDPipe) materialId: string,
  ) {
    return this.collections.add(req.user.id, id, materialId);
  }

  @Delete(':id/materials/:materialId')
  remove(
    @Request() req: SessionRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('materialId', ParseUUIDPipe) materialId: string,
  ) {
    return this.collections.remove(req.user.id, id, materialId);
  }
}
