import { useState } from 'react';
import { useTagSuggestions } from '@/components/tags/PublicationTags';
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
}: {
  id: string;
  name: string;
  initialValue: string;
  selectedLabel: string;
  options?: { id: string; label: string }[];
  className: string;
  describedBy?: string;
  tags?: boolean;
}) {
  const [selected, setSelected] = useState({ id: initialValue, label: '' });
  const [draft, setDraft] = useState<string>();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const results = useTagSuggestions(draft ?? '', tags && open, 'classifieds');
  const query = tags ? tagSearchKey(draft ?? '') : normalize(draft ?? '');
  const candidates = tags
    ? results.map(({ key, label }) => ({ id: key, label: `#${label}` }))
    : options.filter(({ label }) => normalize(label).includes(query));
  const matches = candidates.slice(0, 6);
  const label = selected.id
    ? selected.label ||
      (tags ? matches : options).find(({ id }) => id === selected.id)?.label ||
      selectedLabel
    : '';
  const expanded = open && matches.length > 0;
  const list = `${id}-options`;
  const close = () => {
    setOpen(false);
    setActive(-1);
    setDraft(undefined);
  };
  const choose = (option: (typeof matches)[number]) => {
    setSelected(option);
    close();
  };

  return (
    <div className="relative min-w-0">
      <input type="hidden" name={name} value={selected.id} />
      <input
        aria-activedescendant={expanded && matches[active] ? `${list}-${active}` : undefined}
        aria-autocomplete="list"
        aria-controls={expanded ? list : undefined}
        aria-describedby={describedBy}
        aria-expanded={expanded}
        autoComplete="off"
        className={className}
        id={id}
        onBlur={close}
        onChange={(event) => {
          const value = event.target.value;
          setDraft(value);
          if (!value) setSelected({ id: '', label: '' });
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
        placeholder="Buscá o elegí…"
        role="combobox"
        type="search"
        value={draft ?? label}
      />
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
    </div>
  );
}
