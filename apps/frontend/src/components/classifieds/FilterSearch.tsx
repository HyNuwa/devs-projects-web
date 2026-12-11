import { X } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { useTagSuggestions } from '@/components/tags/PublicationTags';
import { cn } from '@/components/ui/shadcn/utils';
import { tagSearchKey } from '@/lib/publication-tags';

const normalize = (value: string) =>
  value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

export function FilterSearch({
  id,
  name,
  initialValue,
  selectedLabel,
  options = [],
  className,
  describedBy,
  tags = false,
  remote,
  ariaLabel,
  placeholder = 'Buscá o elegí…',
  maxLength,
}: {
  id: string;
  name?: string;
  initialValue: string;
  selectedLabel: string;
  options?: { id: string; label: string }[];
  className: string;
  describedBy?: string;
  tags?: boolean;
  ariaLabel?: string;
  placeholder?: string;
  maxLength?: number;
  remote?: {
    value?: string;
    onSelect: (id: string | undefined) => void;
    onQuery: (query: string) => void;
    feedback?: ReactNode;
  };
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState({ id: initialValue, label: '' });
  const [draft, setDraft] = useState<string>();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const results = useTagSuggestions(draft ?? '', tags && open, 'classifieds');
  const query = tags ? tagSearchKey(draft ?? '') : normalize(draft ?? '');
  const candidates = remote
    ? options
    : tags
      ? results.map(({ key, label }) => ({ id: key, label: `#${label}` }))
      : options.filter(({ label }) => normalize(label).includes(query));
  const matches = candidates.slice(0, 6);
  const value = remote ? remote.value : selected.id;
  const label = value
    ? (selected.id === value ? selected.label : '') ||
      (tags ? matches : options).find(({ id }) => id === value)?.label ||
      selectedLabel
    : '';
  const expanded = open && matches.length > 0;
  const list = `${id}-options`;
  const close = () => {
    setOpen(false);
    setActive(-1);
    setDraft(undefined);
    remote?.onQuery('');
  };
  const choose = (option: (typeof matches)[number]) => {
    setSelected(option);
    remote?.onSelect(option.id);
    close();
  };

  return (
    <div
      className="relative min-w-0"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) close();
      }}
    >
      {name ? <input type="hidden" name={name} value={value} /> : null}
      <div className="relative">
        <input
          aria-activedescendant={expanded && matches[active] ? `${list}-${active}` : undefined}
          aria-autocomplete="list"
          aria-controls={expanded ? list : undefined}
          aria-describedby={describedBy}
          aria-expanded={expanded}
          aria-label={ariaLabel}
          autoComplete="off"
          className={cn(className, remote?.value && 'pr-9')}
          id={id}
          maxLength={maxLength}
          onChange={(event) => {
            const value = event.target.value;
            setDraft(value);
            if (!value && !remote) {
              setSelected({ id: '', label: '' });
            }
            remote?.onQuery(value);
            setActive(-1);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === 'Escape') {
              close();
            } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault();
              setOpen(true);
              const step = event.key === 'ArrowDown' ? 1 : -1;
              setActive((index) => Math.min(Math.max(index + step, 0), matches.length - 1));
            } else if (event.key === 'Enter') {
              event.preventDefault();
              if (!expanded) return;
              const highlighted = matches[active];
              if (highlighted) {
                choose(highlighted);
                return;
              }
              if (draft === undefined || draft === label || !query) return;
              const exact = candidates.find(({ id, label }) =>
                tags
                  ? id === query
                  : normalize(id) === query ||
                    normalize(label) === query ||
                    normalize(label).split(' · ')[0] === query,
              );
              if (exact) choose(exact);
            }
          }}
          placeholder={placeholder}
          ref={inputRef}
          role="combobox"
          type={remote ? 'text' : 'search'}
          value={draft ?? label}
        />
        {remote?.value ? (
          <button
            aria-label="Borrar selección de profesor/a"
            className="absolute inset-y-0 right-0 flex w-9 items-center justify-center rounded-r-lg hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
            onClick={() => {
              inputRef.current?.focus();
              close();
              remote.onSelect(undefined);
            }}
            type="button"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        ) : null}
      </div>
      {expanded ? (
        <ul
          className="absolute inset-x-0 top-full z-40 mt-1.5 rounded-xl border-[1.5px] border-foreground bg-card py-1 shadow-pop"
          id={list}
          role="listbox"
        >
          {matches.map((option, index) => (
            <li key={option.id} role="presentation">
              <button
                aria-selected={index === active}
                className="w-full break-words px-3 py-2 text-left font-sans text-sm font-semibold hover:bg-muted aria-selected:bg-muted"
                id={`${list}-${index}`}
                onClick={() => choose(option)}
                onMouseDown={(event) => event.preventDefault()}
                role="option"
                tabIndex={-1}
                type="button"
              >
                {option.label}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {open ? remote?.feedback : null}
    </div>
  );
}
