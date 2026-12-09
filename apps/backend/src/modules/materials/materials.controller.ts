import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Param,
  ParseUUIDPipe,
  Body,
  Query,
  Request,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  Res,
  NotFoundException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiConsumes,
  ApiBody,
} from '@nestjs/swagger';
import { Response } from 'express';
import * as path from 'path';
import * as fs from 'fs';
import { materialUploadOptions } from './material-upload.options';
import { MaterialsService } from './materials.service';
import { CreateMaterialDto } from './dto/create-material.dto';
import { UpdateMaterialDto } from './dto/update-material.dto';
import { RateMaterialDto } from './dto/rate-material.dto';
import { MaterialsQueryDto } from './dto/materials-query.dto';
import { SavedMaterialsQueryDto } from './dto/saved-materials-query.dto';
import {
  MaterialHelpfulnessStateDto,
  MaterialResponseDto,
  MaterialViewerStateDto,
  SavedMaterialStateDto,
} from './dto/material-response.dto';
import {
  SetMaterialHelpfulnessDto,
  SetSavedMaterialDto,
} from './dto/set-material-viewer-state.dto';
import { Public } from '../../common/decorators/public.decorator';
import { RequiresActiveAccount } from '../moderation/active-account.guard';

@ApiTags('Materials')
@ApiBearerAuth()
@Controller('materials')
export class MaterialsController {
  constructor(private materialsService: MaterialsService) {}

  @Post()
  @RequiresActiveAccount()
  @ApiOperation({ summary: 'Subir un nuevo material' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        title: { type: 'string' },
        description: { type: 'string' },
        subjectId: { type: 'string' },
        resourceType: {
          type: 'string',
          enum: [
            'PARCIAL',
            'FINAL',
            'APUNTE',
            'RESUMEN',
            'TRABAJO_PRACTICO',
            'GUIA_EJERCICIOS',
            'OTRO',
          ],
        },
        academicYear: { type: 'integer', nullable: true },
        professorId: { type: 'string', format: 'uuid', nullable: true },
        shift: {
          type: 'string',
          enum: ['MANANA', 'TARDE', 'NOCHE', 'NO_INDICO'],
          nullable: true,
        },
      },
      required: ['file', 'title', 'subjectId', 'resourceType'],
    },
  })
  @ApiResponse({ status: 201, type: MaterialResponseDto })
  @ApiResponse({ status: 400, description: 'Archivo inválido' })
  @UseInterceptors(FileInterceptor('file', materialUploadOptions))
  async create(
    @Request() req: { user: { id: string; role: string } },
    @Body() dto: CreateMaterialDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('No se proporcionó ningún archivo');
    }
    return this.materialsService.create(dto, file, req.user.id);
  }

  @Get()
  @Public()
  @ApiOperation({ summary: 'Listar materiales' })
  @ApiResponse({ status: 200, type: [MaterialResponseDto] })
  async findAll(@Query() query: MaterialsQueryDto) {
    return this.materialsService.findAll(query);
  }

  @Get('saved')
  @ApiOperation({
    summary: 'Listar mis materiales guardados, solo los visibles',
  })
  @ApiResponse({
    status: 200,
    description: 'Página privada con data (materiales y savedAt) y meta',
  })
  @ApiResponse({ status: 401, description: 'Sesión requerida' })
  findSaved(
    @Request() req: { user: { id: string } },
    @Query() query: SavedMaterialsQueryDto,
  ) {
    return this.materialsService.findSaved(req.user.id, query);
  }

  @Get(':id')
  @Public()
  @ApiOperation({ summary: 'Obtener material por ID' })
  @ApiResponse({ status: 200, type: MaterialResponseDto })
  @ApiResponse({ status: 404, description: 'Material no encontrado' })
  async findById(@Param('id', ParseUUIDPipe) id: string) {
    return this.materialsService.findById(id);
  }

  @Patch(':id')
  @RequiresActiveAccount()
  @ApiOperation({ summary: 'Actualizar material (solo autor)' })
  @ApiResponse({ status: 200, type: MaterialResponseDto })
  @ApiResponse({ status: 403, description: 'Sin permisos' })
  @ApiResponse({ status: 404, description: 'Material no encontrado' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMaterialDto,
    @Request() req: { user: { id: string; role: string } },
  ) {
    return this.materialsService.update(id, dto, req.user.id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Eliminar material (soft delete, solo autor)' })
  @ApiResponse({ status: 200, description: 'Material eliminado' })
  @ApiResponse({ status: 403, description: 'Sin permisos' })
  @ApiResponse({ status: 404, description: 'Material no encontrado' })
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: { id: string; role: string } },
  ) {
    return this.materialsService.remove(id, req.user.id);
  }

  @Get(':id/download')
  @Public()
  @ApiOperation({ summary: 'Descargar archivo de material' })
  @ApiResponse({ status: 200, description: 'Archivo del material' })
  @ApiResponse({ status: 404, description: 'Material o archivo no encontrado' })
  async download(@Param('id', ParseUUIDPipe) id: string, @Res() res: Response) {
    const material = await this.materialsService.download(id);

    // Si el archivo vive en Google Drive, redirigir a su URL de descarga.
    if (material.driveDownloadUrl) {
      return res.redirect(material.driveDownloadUrl);
    }

    const filePath = path.join(
      process.cwd(),
      'public',
      'uploads',
      'materials',
      path.basename(material.fileUrl),
    );

    if (!fs.existsSync(filePath)) {
      throw new NotFoundException('Archivo no encontrado en el servidor');
    }

    res.sendFile(filePath);
  }

  @Post(':id/rate')
  @ApiOperation({ summary: 'Calificar un material' })
  @ApiResponse({ status: 200, type: MaterialResponseDto })
  @ApiResponse({ status: 404, description: 'Material no encontrado' })
  async rate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RateMaterialDto,
    @Request() req: { user: { id: string; role: string } },
  ) {
    return this.materialsService.rate(id, req.user.id, dto);
  }

  @Get(':id/viewer-state')
  @ApiOperation({ summary: 'Obtener mi estado de interacción con el material' })
  @ApiResponse({ status: 200, type: MaterialViewerStateDto })
  async getViewerState(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: { id: string } },
  ) {
    return this.materialsService.getViewerState(id, req.user.id);
  }

  @Put(':id/helpfulness')
  @RequiresActiveAccount()
  @ApiOperation({ summary: 'Establecer mi estado Me sirvió' })
  @ApiResponse({ status: 200, type: MaterialHelpfulnessStateDto })
  async setHelpfulness(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetMaterialHelpfulnessDto,
    @Request() req: { user: { id: string } },
  ) {
    return this.materialsService.setHelpfulness(id, req.user.id, dto.isHelpful);
  }

  @Put(':id/saved')
  @ApiOperation({ summary: 'Establecer mi estado de material guardado' })
  @ApiResponse({ status: 200, type: SavedMaterialStateDto })
  async setSaved(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetSavedMaterialDto,
    @Request() req: { user: { id: string } },
  ) {
    return this.materialsService.setSaved(
      id,
      req.user.id,
      dto.isSaved,
      dto.confirmedCollectionCount,
    );
  }

  @Get(':id/ratings')
  @Public()
  @ApiOperation({ summary: 'Listar calificaciones de un material' })
  @ApiResponse({ status: 200, description: 'Lista de calificaciones' })
  async getRatings(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.materialsService.getRatings(id, {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }
}
