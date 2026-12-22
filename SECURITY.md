# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in **Kindred**, please report it responsibly via email rather than filing a public issue:

- **Contact:** [zeroneblaize+github@gmail.com](mailto:zeroneblaize+github@gmail.com)
- **Expected response:** Initial acknowledgment within 72 hours.

## Built-in Security & Safety Controls

- **Media Upload Verification (`server/src/guardrails/uploadGuard.ts`):** Validates JPEG, PNG, and WebP binary magic bytes up to 5 MB to prevent disguised script/SVG uploads.
- **Content & Secret Guardrails (`server/src/guardrails/contentGuard.ts`):** Blocks credential/token leaks (`sk-`, `ghp_`, `AKIA`, private keys), HTML/script injection, and unsafe URL schemes (`javascript:`, `data:`).
- **Authentication & Transport:** Passwords are hashed with `bcryptjs`, sessions use signed JWTs, HTTP headers are hardened via `helmet`, and API endpoints enforce rate limits.
- **No Production Secrets in Source:** Never commit `.env` files, real JWT secrets, or production database credentials. Configure `JWT_SECRET` and optional `MONGODB_URI` via environment variables.
