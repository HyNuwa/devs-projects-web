import { Module } from '@nestjs/common';
import * as path from 'node:path';

import { ModerationCoreModule } from '../moderation/moderation-core.module';
import { EventFichaService } from './event-ficha.service';
import { EVENT_IMAGE_ROOT, EventImageService } from './event-image.service';
import { EventListingService } from './event-listing.service';
import { EventMarksService } from './event-marks.service';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';

@Module({
  imports: [ModerationCoreModule],
  controllers: [EventsController],
  providers: [
    EventsService,
    EventListingService,
    EventFichaService,
    EventMarksService,
    EventImageService,
    {
      provide: EVENT_IMAGE_ROOT,
      useFactory: () => path.join(process.cwd(), 'public', 'uploads', 'events'),
    },
  ],
  exports: [EventListingService],
})
export class EventsModule {}
