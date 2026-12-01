import { DiscoveryFacultyDto } from './discovery-faculty.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ClassifiedIntent,
  EventCategory,
  MaterialResourceType,
} from '../../../generated/prisma';

export class DiscoverySubjectSuggestionDto {
  @ApiProperty({ enum: ['SUBJECT'] })
  kind: 'SUBJECT';

  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiPropertyOptional({ nullable: true })
  code: string | null;

  @ApiProperty({ type: DiscoveryFacultyDto })
  faculty: DiscoveryFacultyDto;
}

export class DiscoveryMaterialSubjectDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiPropertyOptional({ nullable: true })
  code: string | null;
}

export class DiscoveryMaterialSuggestionDto {
  @ApiProperty({ enum: ['MATERIAL'] })
  kind: 'MATERIAL';

  @ApiProperty()
  id: string;

  @ApiProperty()
  title: string;

  @ApiProperty({ enum: MaterialResourceType })
  resourceType: MaterialResourceType;

  @ApiProperty({ type: DiscoveryMaterialSubjectDto })
  subject: DiscoveryMaterialSubjectDto;
}

export class DiscoveryEventFacultyDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  shortName: string;
}

export class DiscoveryEventDateDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  startsAt: Date;

  @ApiPropertyOptional({ nullable: true })
  endsAt: Date | null;
}

/** An evento with an upcoming fecha; it links to `/eventos/<id>?date=<nextDate.id>`. */
export class DiscoveryEventSuggestionDto {
  @ApiProperty({ enum: ['EVENT'] })
  kind: 'EVENT';

  @ApiProperty()
  id: string;

  @ApiProperty()
  title: string;

  @ApiProperty({ enum: EventCategory })
  category: string;

  @ApiProperty({ type: DiscoveryEventFacultyDto })
  faculty: DiscoveryEventFacultyDto;

  @ApiProperty({
    type: DiscoveryEventDateDto,
    description: 'Su próxima fecha',
  })
  nextDate: DiscoveryEventDateDto;
}

export class DiscoveryClassifiedSuggestionDto {
  @ApiProperty({ enum: ['CLASSIFIED'] })
  kind: 'CLASSIFIED';

  @ApiProperty()
  id: string;

  @ApiProperty()
  title: string;

  @ApiProperty({ enum: ClassifiedIntent })
  intent: ClassifiedIntent;
}

export class DiscoverySuggestionsResponseDto {
  @ApiProperty({ type: [DiscoverySubjectSuggestionDto] })
  subjects: DiscoverySubjectSuggestionDto[];

  @ApiProperty({ type: [DiscoveryMaterialSuggestionDto] })
  materials: DiscoveryMaterialSuggestionDto[];

  @ApiProperty({
    type: [DiscoveryEventSuggestionDto],
    description:
      'Eventos públicos con una fecha próxima cuyo título o descripción coincide; primero los de título',
  })
  events: DiscoveryEventSuggestionDto[];

  @ApiProperty({ type: [DiscoveryClassifiedSuggestionDto] })
  classifieds: DiscoveryClassifiedSuggestionDto[];
}
