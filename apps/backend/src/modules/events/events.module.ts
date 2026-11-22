import { Module } from '@nestjs/common';

import { ModerationCoreModule } from '../moderation/moderation-core.module';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';

@Module({
  imports: [ModerationCoreModule],
  controllers: [EventsController],
  providers: [EventsService],
})
export class EventsModule {}
