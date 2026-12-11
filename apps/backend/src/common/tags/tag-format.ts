export type PublicationTag = { key: string; label: string };
export const TAG_LIMIT = 5;
export const TAG_ERROR =
  'Ingresá hasta 5 etiquetas de 2 a 30 caracteres, solo con letras, números o guiones.';

function tagText(value: string) {
  return value
    .trim()
    .replace(/^#/, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/gu, '-');
}

export function tagSearchKey(value: string) {
  return tagText(value)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .normalize('NFC');
}

export function readTag(value: unknown): PublicationTag | null {
  if (typeof value !== 'string') return null;
  const label = tagText(value).normalize('NFC');
  return /^[\p{L}\p{Nd}-]{2,30}$/u.test(label)
    ? { label, key: tagSearchKey(label) }
    : null;
}
