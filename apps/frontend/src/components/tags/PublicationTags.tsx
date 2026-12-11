'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, X } from 'lucide-react';
import { FormField } from '@/components/experiences/forms/FormSection';
import { Button, Input } from '@/components/ui/shadcn';
import { cn } from '@/components/ui/shadcn/utils';
import {
  readTag,
  suggestTags,
  TAG_ERROR,
  TAG_LIMIT,
  tagSearchKey,
  type PublicationTag,
  type TagScope,
} from '@/lib/publication-tags';

export const publicationChipClassName =
  'inline-flex max-w-full min-w-0 items-center gap-1 rounded-full border border-line bg-muted px-2.5 py-1 text-xs font-bold text-foreground';

export function TagChips({
  tags,
  href,
  className,
}: {
  tags?: PublicationTag[];
  href?: string;
  className?: string;
}) {
  if (!tags?.length) return null;
  return (
    <ul aria-label="Etiquetas" className={cn('flex min-w-0 flex-wrap gap-1.5', className)}>
      {tags.map(({ key, label }) => (
        <li className="min-w-0 max-w-full" key={key}>
          {href ? (
            <Link
              className={cn(
                publicationChipClassName,
                'hover:border-link hover:text-link focus-visible:ring-2 focus-visible:ring-ring',
              )}
              href={`${href}${href.includes('?') ? '&' : '?'}tag=${encodeURIComponent(key)}`}
            >
              <span className="[overflow-wrap:anywhere]">#{label}</span>
            </Link>
          ) : (
            <span className={cn(publicationChipClassName, '[overflow-wrap:anywhere]')}>
              #{label}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

export function useTagSuggestions(q: string, enabled: boolean, scope?: TagScope) {
  const [result, setResult] = useState<{ q: string; tags: PublicationTag[] }>();
  useEffect(() => {
    if (!enabled) return;
    const abort = new AbortController();
    const timer = window.setTimeout(
      () => {
        void suggestTags(q, scope, abort.signal)
          .then((tags) => {
            if (!abort.signal.aborted) setResult({ q, tags });
          })
          .catch(() => undefined);
      },
      q ? 150 : 0,
    );
    return () => {
      window.clearTimeout(timer);
      abort.abort();
    };
  }, [enabled, q, scope]);
  return enabled && result?.q === q ? result.tags : [];
}

export function TagField({
  id,
  values,
  onChange,
}: {
  id: string;
  values: string[];
  onChange: (values: string[]) => void;
}) {
  const [entry, setEntry] = useState('');
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState('');
  const keys = new Set(values.map(tagSearchKey));
  const full = values.length >= TAG_LIMIT;
  const suggestions = useTagSuggestions(entry, focused && !full).filter(
    ({ key }) => !keys.has(key),
  );
  const add = (value: string) => {
    const tag = readTag(value);
    if (!tag || (full && !keys.has(tag.key))) {
      setError(TAG_ERROR);
      return;
    }
    if (!keys.has(tag.key)) onChange([...values, tag.label]);
    setEntry('');
    setError('');
  };

  return (
    <FormField
      error={error || undefined}
      help="Agregá hasta 5 etiquetas. Presioná Enter o usá el botón Agregar."
      htmlFor={id}
      id={id}
      label="Etiquetas"
      requirement="optional"
    >
      <div
        className="grid min-w-0 gap-2"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
        }}
      >
        {values.length ? (
          <ul aria-label="Etiquetas elegidas" className="flex min-w-0 flex-wrap gap-2">
            {values.map((label) => (
              <li className="min-w-0 max-w-full" key={tagSearchKey(label)}>
                <button
                  className={cn(
                    publicationChipClassName,
                    'min-h-9 hover:border-link hover:text-link',
                  )}
                  type="button"
                  aria-label={`Quitar #${label}`}
                  onClick={() => {
                    onChange(values.filter((value) => value !== label));
                    setError('');
                  }}
                >
                  <span className="[overflow-wrap:anywhere]">#{label}</span>
                  <X aria-hidden="true" className="size-3.5 shrink-0" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="flex min-w-0 items-center gap-2">
          <Input
            aria-describedby={`${id}-help${error ? ` ${id}-error` : ''}`}
            aria-invalid={Boolean(error)}
            className="min-h-11 min-w-0 rounded-xl border-[1.5px] border-foreground bg-card"
            id={id}
            disabled={full}
            value={entry}
            placeholder="Ej.: #límites"
            onFocus={() => setFocused(true)}
            onChange={(event) => {
              setEntry(event.target.value);
              setError('');
              setFocused(true);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') setFocused(false);
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                event.preventDefault();
                if (entry.trim()) add(entry);
              }
            }}
          />
          <Button
            className="min-h-11 shrink-0"
            disabled={full || !entry.trim()}
            type="button"
            variant="outline"
            onClick={() => add(entry)}
          >
            <Plus aria-hidden="true" className="size-4" /> Agregar
          </Button>
        </div>
        {suggestions.length ? (
          <ul aria-label="Etiquetas sugeridas" className="flex min-w-0 flex-wrap gap-1.5">
            {suggestions.map(({ key, label }) => (
              <li className="min-w-0 max-w-full" key={key}>
                <button
                  className={cn(
                    publicationChipClassName,
                    'min-h-8 hover:border-link hover:text-link',
                  )}
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => add(label)}
                >
                  <Plus aria-hidden="true" className="size-3 shrink-0" />
                  <span className="[overflow-wrap:anywhere]">#{label}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </FormField>
  );
}

export function TagFilter({
  id,
  name,
  value,
  scope,
  className,
  onChange,
}: {
  id: string;
  name?: string;
  value: string;
  scope: TagScope;
  className?: string;
  onChange: (value: string) => void;
}) {
  const tags = useTagSuggestions('', true, scope);
  return (
    <select
      aria-label="Etiqueta"
      className={className}
      id={id}
      name={name}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">Todas las etiquetas</option>
      {value && !tags.some(({ key }) => key === value) ? (
        <option value={value}>#{value}</option>
      ) : null}
      {tags.map(({ key, label }) => (
        <option key={key} value={key}>
          #{label}
        </option>
      ))}
    </select>
  );
}
