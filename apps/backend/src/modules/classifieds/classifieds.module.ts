import { Module } from '@nestjs/common';
import { ModerationCoreModule } from '../moderation/moderation-core.module';
import { ClassifiedsController } from './classifieds.controller';
import { ClassifiedsService } from './classifieds.service';
import { ClassifiedPhotos } from './classified-photos';
import { ClassifiedDiscoveryService } from './classified-discovery.service';

@Module({
  imports: [ModerationCoreModule],
  controllers: [ClassifiedsController],
  providers: [ClassifiedsService, ClassifiedPhotos, ClassifiedDiscoveryService],
  exports: [ClassifiedsService, ClassifiedDiscoveryService],
})
export class ClassifiedsModule {}
