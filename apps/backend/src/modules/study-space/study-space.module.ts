import { Module } from '@nestjs/common';
import { MochilaController } from './mochila.controller';
import { MochilaService } from './mochila.service';

@Module({ controllers: [MochilaController], providers: [MochilaService] })
export class StudySpaceModule {}
