import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Query,
  Body,
  Request,
  ParseUUIDPipe,
  UseGuards,
  NotFoundException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiQuery,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { SubjectsService } from './subjects.service';
import { CreateCourseReviewDto } from './dto/create-course-review.dto';
import { CreateExamExperienceDto } from './dto/create-exam-experience.dto';
import { Public } from '../../common/decorators/public.decorator';
import { RateLimit, RateLimitGuard } from '../rate-limit/rate-limit.guard';
import { RequiresActiveAccount } from '../moderation/active-account.guard';

@ApiTags('Subjects')
@ApiBearerAuth()
@Controller('subjects')
export class SubjectsController {
  constructor(private subjectsService: SubjectsService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Listar materias' })
  @ApiResponse({ status: 200, description: 'Lista de materias' })
  @ApiQuery({
    name: 'facultyId',
    required: false,
    type: String,
    format: 'uuid',
  })
  findAll(
    @Query('facultyId', new ParseUUIDPipe({ optional: true }))
    facultyId?: string,
  ) {
    return this.subjectsService.findAll(facultyId);
  }

  @Public()
  @Get(':code/current')
  @ApiOperation({
    summary: 'Si el código es viejo, la dirección actual de la materia',
  })
  async current(@Param('code') code: string) {
    // Cheap check for the materia page: an old code of a renamed materia
    // redirects; a current or unknown one renders as usual.
    const current = await this.subjectsService.renamedCode(code);
    return {
      redirect: current ? `/materias/${encodeURIComponent(current)}` : null,
    };
  }

  @Public()
  @Get(':code')
  @ApiOperation({ summary: 'Obtener hub de una materia por código' })
  @ApiResponse({
    status: 200,
    description: 'Ficha de la materia con estadísticas',
  })
  @ApiResponse({ status: 404, description: 'Materia no encontrada' })
  async findByCode(@Param('code') code: string) {
    try {
      return await this.subjectsService.findByCode(code);
    } catch (error) {
      // An old code of a renamed materia answers with its current address.
      if (!(error instanceof NotFoundException)) throw error;
      const current = await this.subjectsService.renamedCode(code);
      if (!current) throw error;
      return { redirect: `/materias/${encodeURIComponent(current)}` };
    }
  }

  @Public()
  @Get(':code/reviews')
  @ApiOperation({ summary: 'Listar reseñas de cursada de una materia' })
  @ApiResponse({ status: 200, description: 'Reseñas y desglose por condición' })
  getReviews(@Param('code') code: string) {
    return this.subjectsService.getReviews(code);
  }

  @Post(':code/reviews')
  @RequiresActiveAccount()
  @RateLimit('communityWrite')
  @UseGuards(RateLimitGuard)
  @ApiOperation({ summary: 'Crear una reseña de cursada independiente' })
  @ApiResponse({ status: 201, description: 'Reseña creada' })
  createReview(
    @Param('code') code: string,
    @Request() req: { user: { id: string } },
    @Body() dto: CreateCourseReviewDto,
  ) {
    return this.subjectsService.createReview(code, req.user.id, dto);
  }

  @Put('reviews/:id')
  @RequiresActiveAccount()
  @RateLimit('communityWrite')
  @UseGuards(RateLimitGuard)
  @ApiOperation({ summary: 'Editar mi reseña de cursada' })
  @ApiResponse({ status: 200, description: 'Reseña actualizada' })
  updateReview(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: { id: string } },
    @Body() dto: CreateCourseReviewDto,
  ) {
    return this.subjectsService.updateReview(id, req.user.id, dto);
  }

  @Get('reviews/:id/management')
  @ApiOperation({ summary: 'Vista privada de mi reseña (estado y motivo)' })
  getReviewManagement(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: { id: string } },
  ) {
    return this.subjectsService.getReviewManagementView(id, req.user.id);
  }

  @Get('exams/:id/management')
  @ApiOperation({ summary: 'Vista privada de mi experiencia de final' })
  getExamManagement(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: { id: string } },
  ) {
    return this.subjectsService.getExamManagementView(id, req.user.id);
  }

  @Delete('reviews/:id')
  @ApiOperation({ summary: 'Eliminar mi reseña de cursada' })
  @ApiResponse({ status: 200, description: 'Reseña eliminada' })
  deleteReview(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: { id: string } },
  ) {
    return this.subjectsService.deleteReview(id, req.user.id);
  }

  @Public()
  @Get(':code/exams')
  @ApiOperation({ summary: 'Listar experiencias de final de una materia' })
  @ApiResponse({ status: 200, description: 'Experiencias de final' })
  getExams(@Param('code') code: string) {
    return this.subjectsService.getExams(code);
  }

  @Post(':code/exams')
  @RequiresActiveAccount()
  @RateLimit('communityWrite')
  @UseGuards(RateLimitGuard)
  @ApiOperation({ summary: 'Crear una experiencia de final' })
  @ApiResponse({ status: 201, description: 'Experiencia creada' })
  createExam(
    @Param('code') code: string,
    @Request() req: { user: { id: string } },
    @Body() dto: CreateExamExperienceDto,
  ) {
    return this.subjectsService.createExam(code, req.user.id, dto);
  }

  @Put('exams/:id')
  @RequiresActiveAccount()
  @RateLimit('communityWrite')
  @UseGuards(RateLimitGuard)
  @ApiOperation({ summary: 'Editar mi experiencia de final' })
  @ApiResponse({ status: 200, description: 'Experiencia actualizada' })
  updateExam(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: { id: string } },
    @Body() dto: CreateExamExperienceDto,
  ) {
    return this.subjectsService.updateExam(id, req.user.id, dto);
  }

  @Delete('exams/:id')
  @ApiOperation({ summary: 'Eliminar mi experiencia de final' })
  @ApiResponse({ status: 200, description: 'Experiencia eliminada' })
  deleteExam(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: { id: string } },
  ) {
    return this.subjectsService.deleteExam(id, req.user.id);
  }
}
