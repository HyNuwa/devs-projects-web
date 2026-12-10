import { BadRequestException } from '@nestjs/common';
import { isEmail, isUUID } from 'class-validator';
import { normalizeTags } from '../../common/tags/publication-tags';
import {
  ClassifiedCategory,
  ClassifiedContactMethod,
  ClassifiedIntent,
  ClassifiedPriceMode,
  EventModality,
} from '../../generated/prisma';
import { normalizeEventTitle, usesUrlShortener } from '../events/event-rules';

export const normalizeClassifiedText = (text: string) =>
  normalizeEventTitle(text)
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

export const isTutoring = (intent: ClassifiedIntent) =>
  intent === 'OFFER_TUTORING' || intent === 'SEEK_TUTORING';

export function parseClassifiedInput(input: unknown) {
  const invalid = (message: string): never => {
    throw new BadRequestException(message);
  };
  if (typeof input !== 'object' || !input || Array.isArray(input)) {
    return invalid('El aviso no es válido.');
  }
  const body = input as Record<string, unknown>;
  const readText = (
    key: string,
    name: string,
    max: number,
    required = false,
  ) => {
    const value = body[key];
    if (value === undefined && !required) return undefined;
    if (
      typeof value !== 'string' ||
      value.trim().length > max ||
      !value.trim()
    ) {
      return invalid(`${name}: ingresá un texto de hasta ${max} caracteres.`);
    }
    return value.trim();
  };
  const readChoice = <T extends string>(
    key: string,
    choices: readonly T[],
    name: string,
    required = false,
  ) => {
    if (body[key] === undefined && !required) return undefined;
    const choice = choices.find((value) => value === body[key]);
    return choice ?? invalid(`${name}: elegí una opción válida.`);
  };
  const intent = readChoice(
    'intent',
    Object.values(ClassifiedIntent),
    'Intención',
    true,
  )!;
  const tutoring = isTutoring(intent);
  const allowed = new Set([
    'facultyId',
    'intent',
    'title',
    'description',
    'contactMethod',
    'contactValue',
    'confirmed',
    'subjectIds',
    'tags',
    'price',
    ...(tutoring ? ['modality', 'schedule'] : ['category', 'delivery']),
    ...(intent === 'SELL' ? ['condition', 'priceMode'] : []),
  ]);
  if (Object.keys(body).some((key) => !allowed.has(key))) {
    return invalid(
      'El aviso contiene campos que no corresponden a esta intención.',
    );
  }
  if (body.confirmed !== true)
    return invalid('Confirmá que tu aviso cumple las normas.');
  const facultyId = readText('facultyId', 'Facultad', 36, true)!;
  if (!isUUID(facultyId)) return invalid('Elegí una facultad válida.');
  const title = readText('title', 'Título', 120, true)!;
  const description = readText('description', 'Descripción', 2000, true)!;
  const normalizedTitle = normalizeClassifiedText(title);
  if (!normalizedTitle) return invalid('El título necesita letras o números.');
  const contactMethod = readChoice(
    'contactMethod',
    Object.values(ClassifiedContactMethod),
    'Contacto',
    true,
  )!;
  const rawContact = readText('contactValue', 'Contacto', 254, true)!;
  const contactValue =
    contactMethod === 'WHATSAPP'
      ? rawContact.replace(/[\s()+-]/g, '')
      : contactMethod === 'TELEGRAM'
        ? rawContact.replace(/^@/, '')
        : rawContact;
  if (
    !(contactMethod === 'EMAIL'
      ? isEmail(contactValue) && !/[?&#%]/u.test(contactValue)
      : contactMethod === 'TELEGRAM'
        ? /^[a-zA-Z][a-zA-Z0-9_]{4,31}$/.test(contactValue)
        : /^[1-9][0-9]{7,14}$/.test(contactValue))
  ) {
    return invalid('Ingresá un contacto válido para el medio elegido.');
  }
  const subjects = body.subjectIds ?? [];
  if (
    !Array.isArray(subjects) ||
    subjects.length > (tutoring ? 10 : 1) ||
    !subjects.every(
      (value): value is string => typeof value === 'string' && isUUID(value),
    ) ||
    new Set(subjects.map((value: string) => value.toLowerCase())).size !==
      subjects.length
  ) {
    return invalid('Elegí materias válidas, sin repetirlas.');
  }
  const mode = readChoice(
    'priceMode',
    Object.values(ClassifiedPriceMode),
    'Tipo de precio',
    intent === 'SELL',
  );
  const price = body.price;
  if (
    (mode === 'FIXED' && price === undefined) ||
    (price !== undefined &&
      (typeof price !== 'number' ||
        !Number.isInteger(price) ||
        price < 1 ||
        price > 2147483647 ||
        mode === 'FREE'))
  ) {
    return invalid(
      'Ingresá un precio entero mayor que cero o elegí «Lo regalo».',
    );
  }
  return {
    facultyId,
    intent,
    title,
    description,
    normalizedTitle,
    contactMethod,
    contactValue,
    normalizedDescription: normalizeClassifiedText(description),
    category:
      readChoice(
        'category',
        Object.values(ClassifiedCategory),
        'Categoría',
        !tutoring,
      ) ?? null,
    condition: readText('condition', 'Estado', 80, intent === 'SELL') ?? null,
    delivery: readText('delivery', 'Entrega', 200) ?? null,
    priceMode: mode ?? null,
    price: typeof price === 'number' ? price : null,
    modality:
      readChoice(
        'modality',
        Object.values(EventModality),
        'Modalidad',
        intent === 'OFFER_TUTORING',
      ) ?? null,
    schedule: readText('schedule', 'Disponibilidad', 200) ?? null,
    subjectIds: subjects.map((value) => value.toLowerCase()),
    tags: body.tags === undefined ? undefined : normalizeTags(body.tags),
  };
}

export function containsShortenedLink(...fields: (string | null)[]) {
  return fields.some((field) =>
    (
      field?.match(
        /(?:https?:\/\/|\b)(?:[\p{L}\d-]+\.)+[\p{L}]{2,}(?::\d+)?(?:\/[^\s<>]*)?/giu,
      ) ?? []
    ).some((url) =>
      usesUrlShortener(/^https?:/i.test(url) ? url : `https://${url}`),
    ),
  );
}
