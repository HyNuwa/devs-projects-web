import { BadRequestException } from '@nestjs/common';
import { readTag, TAG_ERROR, TAG_LIMIT } from './tag-format';
export { tagSearchKey } from './tag-format';

const invalid = () => new BadRequestException(TAG_ERROR);

export function tagFilterKey(value: unknown) {
  if (value === undefined) return undefined;
  const tag = readTag(value);
  if (!tag) throw invalid();
  return tag.key;
}

export function normalizeTags(value?: unknown) {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw invalid();
  const tags = new Map<
    string,
    { label: string; key: string; position: number }
  >();
  for (const entry of value) {
    const tag = readTag(entry);
    if (!tag) throw invalid();
    if (tags.has(tag.key)) continue;
    if (tags.size === TAG_LIMIT) throw invalid();
    tags.set(tag.key, { ...tag, position: tags.size });
  }
  return [...tags.values()];
}

export const tagSelect = {
  orderBy: { position: 'asc' },
  select: { key: true, label: true },
} as const;
