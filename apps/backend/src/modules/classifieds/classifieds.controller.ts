import {
  BadRequestException,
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
  StreamableFile,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator';
import {
  OptionalSessionGuard,
  type SessionUser,
} from '../events/optional-session.guard';
import { RequiresActiveAccount } from '../moderation/active-account.guard';
import { RateLimit, RateLimitGuard } from '../rate-limit/rate-limit.guard';
import { ClassifiedUpload } from './classified-photos';
import { ClassifiedDiscoveryService } from './classified-discovery.service';
import { ClassifiedsService } from './classifieds.service';

type SignedIn = { user: { id: string } };
const noticeId = new ParseUUIDPipe({
  exceptionFactory: () =>
    new BadRequestException('El identificador no es válido.'),
});

@Controller('classifieds')
export class ClassifiedsController {
  constructor(
    private readonly classifieds: ClassifiedsService,
    private readonly discovery: ClassifiedDiscoveryService,
  ) {}

  @Get()
  @Public()
  @UseGuards(OptionalSessionGuard)
  @Header('Cache-Control', 'private, no-store')
  list(
    @Request() req: { user?: SessionUser },
    @Query() query: Record<string, unknown>,
  ) {
    return this.discovery.list(req.user?.id, query);
  }

  @Get(':id')
  @Public()
  @UseGuards(OptionalSessionGuard)
  @Header('Cache-Control', 'private, no-store')
  detail(
    @Request() req: { user?: SessionUser },
    @Param('id', noticeId) id: string,
  ) {
    return this.discovery.detail(id, req.user?.id);
  }

  @Post(':id/contact')
  @HttpCode(200)
  @Header('Cache-Control', 'private, no-store')
  contact(@Param('id', noticeId) id: string) {
    return this.discovery.contact(id);
  }

  @Put(':id/save')
  save(@Request() req: SignedIn, @Param('id', noticeId) id: string) {
    return this.discovery.save(id, req.user.id);
  }

  @Delete(':id/save')
  unsave(@Request() req: SignedIn, @Param('id', noticeId) id: string) {
    return this.discovery.unsave(id, req.user.id);
  }

  @Post()
  @RequiresActiveAccount()
  @RateLimit('communityWrite')
  @UseGuards(RateLimitGuard)
  @UseInterceptors(ClassifiedUpload)
  create(
    @Request() req: SignedIn,
    @Body() body: unknown,
    @UploadedFiles() files?: Express.Multer.File[],
  ) {
    return this.classifieds.create(req.user.id, body, files);
  }

  @Get(':id/edit')
  @Header('Cache-Control', 'private, no-store')
  editable(@Request() req: SignedIn, @Param('id', noticeId) id: string) {
    return this.classifieds.editable(req.user.id, id);
  }

  @Patch(':id')
  @RequiresActiveAccount()
  @RateLimit('communityWrite')
  @UseGuards(RateLimitGuard)
  @UseInterceptors(ClassifiedUpload)
  edit(
    @Request() req: SignedIn,
    @Param('id', noticeId) id: string,
    @Body() body: unknown,
    @UploadedFiles() files?: Express.Multer.File[],
  ) {
    return this.classifieds.edit(
      req.user.id,
      id,
      body,
      files,
      files !== undefined,
    );
  }

  @Patch(':id/availability')
  @RequiresActiveAccount()
  availability(
    @Request() req: SignedIn,
    @Param('id', noticeId) id: string,
    @Body() body: { action?: unknown },
  ) {
    return this.classifieds.availability(req.user.id, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  delete(@Request() req: SignedIn, @Param('id', noticeId) id: string) {
    return this.classifieds.delete(req.user.id, id);
  }

  @Get(':id/photos/:photoId')
  @Public()
  @UseGuards(OptionalSessionGuard)
  @Header('Cache-Control', 'private, no-store')
  @Header('Cross-Origin-Resource-Policy', 'cross-origin')
  async photo(
    @Request() req: { user?: SessionUser },
    @Param('id', noticeId) id: string,
    @Param('photoId', noticeId) photoId: string,
  ) {
    return new StreamableFile(
      await this.classifieds.photo(id, photoId, req.user ?? null),
      { type: 'image/webp' },
    );
  }
}
