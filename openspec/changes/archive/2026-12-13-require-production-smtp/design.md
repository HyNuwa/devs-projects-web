## Decision

Check the raw production environment in the existing Nest configuration validation hook, since defaults on the validated object would mask missing settings. Require `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `FROM_EMAIL` without echoing values in errors. Keep the existing mail transport and non-production defaults; startup validation does not connect to the SMTP provider.
