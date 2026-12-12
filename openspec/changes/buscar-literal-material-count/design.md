## Decision

Share the ranking query's LIKE escaping helper with the Prisma filter used to count and fetch materials. Escape the normalized term before passing it to `contains`, without adding the surrounding wildcards that Prisma already supplies. Keep the normalized term unescaped for ranking's equality comparison.
