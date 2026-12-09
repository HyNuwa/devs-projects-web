import { Module } from '@nestjs/common';
import { MaterialsController } from './materials.controller';
import { MaterialsService } from './materials.service';
import { LocalFileStorageService } from './file-storage.service';
import { GoogleDriveStorageService } from './google-drive-storage.service';
import { RankingModule } from '../ranking/ranking.module';
import { ModerationCoreModule } from '../moderation/moderation-core.module';
import {
  MaterialStudyViewController,
  StudyHistoryController,
} from './study-history.controller';
import { StudyHistoryService } from './study-history.service';
import { MaterialCollectionsController } from './material-collections.controller';
import { MaterialCollectionsService } from './material-collections.service';

@Module({
  imports: [RankingModule, ModerationCoreModule],
  controllers: [
    MaterialsController,
    MaterialStudyViewController,
    StudyHistoryController,
    MaterialCollectionsController,
  ],
  providers: [
    MaterialsService,
    StudyHistoryService,
    MaterialCollectionsService,
    LocalFileStorageService,
    GoogleDriveStorageService,
    {
      provide: 'FILE_STORAGE',
      inject: [GoogleDriveStorageService],
      useFactory: (drive: GoogleDriveStorageService) =>
        drive.isConfigured ? drive : new LocalFileStorageService(),
    },
  ],
  exports: [MaterialsService],
})
export class MaterialsModule {}
