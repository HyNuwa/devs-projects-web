## Decisions

- Filter the professor catalog by a case-insensitive name substring before pagination. Treat LIKE metacharacters as literal text and leave unsearched list calls unchanged.
- Reuse the filter combobox used by Clasificados with bounded, debounced remote suggestions. Resolve an applied professor by ID on reload; only selected IDs, not input text, go in the listing URL.
- Keep immediate selection in the compact Buscar row and draft/apply in sheets and community filters.
