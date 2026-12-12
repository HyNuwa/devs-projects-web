## 1. Buscar reorder

- [x] 1.1 Add a failing test: a sort change that resets the page must call the resources endpoint again but not the suggestions or the materias catalog, and show loading meanwhile.
- [x] 1.2 Keep `SearchContent` mounted across sort and page changes, reuse cached suggestions, and derive loading from stale results.
- [x] 1.3 Measure backend requests per sort change on production builds of main and this branch, and run frontend checks.
