import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  Equals,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  Validate,
  ValidateIf,
  ValidateNested,
  type ValidationArguments,
  ValidatorConstraint,
  type ValidatorConstraintInterface,
} from 'class-validator';

import {
  EventAudience,
  EventCategory,
  EventModality,
} from '../../../generated/prisma';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/**
 * A calendar date and time with an explicit `Z` or offset, so a time never
 * depends on the server's zone. ISO 8601 week and ordinal dates are refused:
 * `new Date()` cannot read them.
 */
const ZONED_TIME =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
const ZONED_TIME_MESSAGE =
  '$property: indicá la fecha y hora con su zona horaria (por ejemplo -03:00)';

/** The largest value of the INTEGER column. */
const MAX_CAPACITY = 2_147_483_647;

const HTTPS_LINK = {
  protocols: ['https'],
  require_protocol: true,
  require_valid_protocol: true,
};
const HTTPS_LINK_MESSAGE =
  '$property: los enlaces tienen que empezar con https://';

/**
 * How long a fecha lasts, in milliseconds, or null when either time is missing
 * or unreadable: the format rule reports that one, so the rules that compare the
 * two times stay silent.
 */
function fechaLengthMs(endsAt: unknown, args: ValidationArguments) {
  const { startsAt } = args.object as { startsAt?: unknown };
  if (typeof endsAt !== 'string' || typeof startsAt !== 'string') return null;
  const length = new Date(endsAt).getTime() - new Date(startsAt).getTime();
  return Number.isNaN(length) ? null : length;
}

@ValidatorConstraint({ name: 'endsAfterStart', async: false })
class EndsAfterStartConstraint implements ValidatorConstraintInterface {
  validate(endsAt: unknown, args: ValidationArguments) {
    const length = fechaLengthMs(endsAt, args);
    return length === null || length > 0;
  }

  defaultMessage() {
    return '$property: el fin tiene que ser después del inicio';
  }
}

/** The longest a fecha may last, so an open end cannot keep it upcoming. */
const MAX_FECHA_MS = 7 * 24 * 3_600_000;

@ValidatorConstraint({ name: 'lastsAtMostSevenDays', async: false })
class LastsAtMostSevenDaysConstraint implements ValidatorConstraintInterface {
  validate(endsAt: unknown, args: ValidationArguments) {
    const length = fechaLengthMs(endsAt, args);
    return length === null || length <= MAX_FECHA_MS;
  }

  defaultMessage() {
    return '$property: una fecha puede durar como máximo 7 días';
  }
}

export class EventDateDto {
  @ApiProperty({ example: '2026-10-17T17:30:00-03:00' })
  @IsISO8601({ strict: true }, { message: ZONED_TIME_MESSAGE })
  @Matches(ZONED_TIME, { message: ZONED_TIME_MESSAGE })
  startsAt: string;

  @ApiPropertyOptional({
    description: 'Después del inicio y hasta 7 días después',
  })
  @IsOptional()
  @IsISO8601({ strict: true }, { message: ZONED_TIME_MESSAGE })
  @Matches(ZONED_TIME, { message: ZONED_TIME_MESSAGE })
  @Validate(EndsAfterStartConstraint)
  @Validate(LastsAtMostSevenDaysConstraint)
  endsAt?: string;
}

/**
 * An evento as its author publishes it (openspec events/publishing «What an
 * evento holds»). The author is always the signed-in account: the body takes no
 * author, organizer name or anonymity.
 */
export class CreateEventDto {
  @ApiProperty({ minLength: 5, maxLength: 120 })
  @Transform(trim)
  @IsString()
  @MinLength(5)
  @MaxLength(120)
  title: string;

  @ApiProperty({ minLength: 20, maxLength: 2000 })
  @Transform(trim)
  @IsString()
  @MinLength(20)
  @MaxLength(2000)
  description: string;

  @ApiProperty({ enum: EventCategory })
  @IsEnum(EventCategory)
  category: EventCategory;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  facultyId: string;

  @ApiProperty({ enum: EventAudience })
  @IsEnum(EventAudience)
  audience: EventAudience;

  @ApiProperty({ enum: EventModality })
  @IsEnum(EventModality)
  modality: EventModality;

  @ApiPropertyOptional({
    maxLength: 200,
    description: 'Aula o espacio; obligatorio salvo para eventos virtuales',
  })
  @ValidateIf(
    (dto: CreateEventDto) =>
      dto.modality !== EventModality.VIRTUAL ||
      (dto.place !== undefined && dto.place !== null),
  )
  @Transform(trim)
  @IsString({
    message:
      '$property: indicá el aula o espacio, salvo que el evento sea virtual',
  })
  @IsNotEmpty({
    message:
      '$property: indicá el aula o espacio, salvo que el evento sea virtual',
  })
  @MaxLength(200)
  place?: string;

  @ApiPropertyOptional({ example: 'https://meet.example.com/x' })
  @IsOptional()
  @IsUrl(HTTPS_LINK, { message: HTTPS_LINK_MESSAGE })
  @MaxLength(500)
  onlineUrl?: string;

  @ApiPropertyOptional({ example: 'https://forms.example.com/x' })
  @IsOptional()
  @IsUrl(HTTPS_LINK, { message: HTTPS_LINK_MESSAGE })
  @MaxLength(500)
  registrationUrl?: string;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: MAX_CAPACITY,
    description: 'Cupo informativo',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_CAPACITY)
  capacity?: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  // The raw value: implicit conversion would turn "false" or 1 into true.
  @Transform(({ obj }: { obj: { isFree?: unknown } }) => obj.isFree)
  @IsBoolean()
  isFree?: boolean;

  @ApiPropertyOptional({ maxLength: 80 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(80)
  priceNote?: string;

  @ApiProperty({ type: [EventDateDto], minItems: 1, maxItems: 10 })
  @IsArray()
  @ArrayMinSize(1, { message: '$property: cargá al menos una fecha' })
  @ArrayMaxSize(10, { message: '$property: podés cargar hasta 10 fechas' })
  @ValidateNested({ each: true })
  @Type(() => EventDateDto)
  dates: EventDateDto[];

  @ApiProperty({
    description:
      'Es un evento real y relacionado con la vida universitaria. No es publicidad de un negocio.',
  })
  // The raw value: implicit conversion would turn "false" or 1 into true.
  @Transform(({ obj }: { obj: { confirmed?: unknown } }) => obj.confirmed)
  @Equals(true, {
    message:
      '$property: confirmá que es un evento real y relacionado con la vida universitaria',
  })
  confirmed: boolean;
}
