import { Module } from '@nestjs/common';
import { EventsModule } from '../events/events.module';
import { ClassifiedsModule } from '../classifieds/classifieds.module';
import { DiscoveryController } from './discovery.controller';
import { DiscoveryService } from './discovery.service';

@Module({
  imports: [EventsModule, ClassifiedsModule],
  controllers: [DiscoveryController],
  providers: [DiscoveryService],
})
export class DiscoveryModule {}
