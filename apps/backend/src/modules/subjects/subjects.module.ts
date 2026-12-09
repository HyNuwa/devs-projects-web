import { Module } from '@nestjs/common';
import { RolesGuard } from '../../common/guards/roles.guard';
import { SubjectsController } from './subjects.controller';
import { SubjectsService } from './subjects.service';
import {
  FollowedSubjectsController,
  SubjectFollowsController,
} from './subject-follows.controller';
import { SubjectFollowsService } from './subject-follows.service';
import { RankingModule } from '../ranking/ranking.module';
import { ModerationCoreModule } from '../moderation/moderation-core.module';

@Module({
  imports: [RankingModule, ModerationCoreModule],
  controllers: [
    SubjectsController,
    SubjectFollowsController,
    FollowedSubjectsController,
  ],
  providers: [SubjectsService, SubjectFollowsService, RolesGuard],
  exports: [SubjectsService],
})
export class SubjectsModule {}
