import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsBoolean,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';

import { EventCategory } from '../../../generated/prisma';

export const EVENT_LISTING_WHEN = ['week', 'weekend'] as const;
export const EVENT_LISTING_TIME = ['morning', 'afternoon', 'night'] as const;

/** `true` and `false` only: implicit conversion would read "false" as true. */
const queryBoolean = ({
  key,
  obj,
}: {
  key: string;
  obj: Record<string, unknown>;
}) => {
  const raw = obj[key];
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  return raw;
};

/** A repeated parameter arrives as an array, a single one as a string. */
const queryList = ({
  key,
  obj,
}: {
  key: string;
  obj: Record<string, unknown>;
}) => {
  const raw = obj[key];
  return Array.isArray(raw) ? raw : [raw];
};

/** The viewer's facultad when the device knows it; `GET /events/featured` takes only this. */
export class ViewerFacultyQueryDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Id de la facultad elegida en «¿Qué estudiás?» en este dispositivo, de cualquier universidad. Se ignora si la cuenta tiene carreras.',
  })
  @IsOptional()
  @IsUUID()
  faculty?: string;
}

/**
 * The «Listing filters» (openspec events/discovery), shared by the listing and
 * the month calendar. Every filter combines with the others.
 */
export class EventFiltersQueryDto extends ViewerFacultyQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString({ message: 'Ingresá una etiqueta válida.' })
  tag?: string;

  @ApiPropertyOptional({
    description:
      'Mi facultad: eventos «Mi facultad» de tus facultades, y todos los de «Toda la universidad» o «Abierto a todos». Necesita una facultad.',
  })
  @IsOptional()
  @Transform(queryBoolean)
  @IsBoolean()
  mine?: boolean;

  @ApiPropertyOptional({
    enum: EVENT_LISTING_WHEN,
    description: 'Esta semana (hoy hasta el domingo) o Fin de semana',
  })
  @IsOptional()
  @IsIn(EVENT_LISTING_WHEN)
  when?: (typeof EVENT_LISTING_WHEN)[number];

  @ApiPropertyOptional({
    enum: EventCategory,
    isArray: true,
    description: 'Uno o más tipos; repetí el parámetro',
  })
  @IsOptional()
  @Transform(queryList)
  @ArrayMaxSize(Object.keys(EventCategory).length)
  @IsEnum(EventCategory, { each: true })
  category?: EventCategory[];

  @ApiPropertyOptional({
    enum: EVENT_LISTING_TIME,
    description:
      'Horario por la hora de inicio en Jujuy: mañana (antes de las 13), tarde (13 a 18:59) o noche (desde las 19)',
  })
  @IsOptional()
  @IsIn(EVENT_LISTING_TIME)
  time?: (typeof EVENT_LISTING_TIME)[number];

  @ApiPropertyOptional({ description: 'Gratis' })
  @IsOptional()
  @Transform(queryBoolean)
  @IsBoolean()
  free?: boolean;

  @ApiPropertyOptional({ description: 'Guardados; necesita sesión' })
  @IsOptional()
  @Transform(queryBoolean)
  @IsBoolean()
  saved?: boolean;

  @ApiPropertyOptional({ description: '«Me interesan»; necesita sesión' })
  @IsOptional()
  @Transform(queryBoolean)
  @IsBoolean()
  interested?: boolean;

  @ApiPropertyOptional({
    description: '«Organizadores que seguís»; necesita sesión',
  })
  @IsOptional()
  @Transform(queryBoolean)
  @IsBoolean()
  followed?: boolean;
}

/** `GET /events/month` (openspec events/discovery «Month calendar»): the listing filters, without a cursor. */
export class MonthEventsQueryDto extends EventFiltersQueryDto {
  @ApiPropertyOptional({
    example: '2026-11',
    description: 'Mes del calendario de Jujuy, AAAA-MM; sin él, el mes actual',
  })
  @IsOptional()
  @Matches(/^[1-9]\d{3}-(0[1-9]|1[0-2])$/, {
    message: '$property: elegí un mes con el formato AAAA-MM',
  })
  month?: string;
}

/** `GET /events` (openspec events/discovery «Eventos listing» and «Listing filters»). */
export class ListEventsQueryDto extends EventFiltersQueryDto {
  @ApiPropertyOptional({
    description:
      'El `nextCursor` de la página anterior, con el mismo visitante y filtros',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  cursor?: string;
}
