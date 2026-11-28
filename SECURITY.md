# Security policy

## Reporting a vulnerability

Please do not open a public issue for security problems. Report them privately
to the repository maintainer (or use GitHub's **Report a vulnerability**
feature) with:

- the affected endpoint or component,
- reproduction steps,
- the impact you believe it has,
- any suggested fix.

You will receive an acknowledgement as soon as possible. Please allow time for
a fix before publishing details.

## Supported versions

Only the latest commit on the default branch is supported.

## Deployment checklist

Before exposing CampusMind AI to real institutional data:

- Set `DJANGO_DEBUG=false` and a unique `DJANGO_SECRET_KEY` of at least 50
  random characters. The project refuses to start otherwise.
- Serve the API over HTTPS. Keep `DJANGO_SECURE_SSL_REDIRECT=true` when a
  proxy terminates TLS.
- Set `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`,
  `CSRF_TRUSTED_ORIGINS`, and `PUBLIC_FRONTEND_HOST`.
- Configure `REDIS_URL` so login, registration, reset, and AI throttles are
  shared across workers instead of per-process.
- Configure PostgreSQL with backups, persistent object storage for PDFs, and
  SMTP (or another provider) plus `PASSWORD_RESET_URL`.
- Encourage (or require through your identity policy) admins to enable TOTP
  two-factor authentication under **profile → Security**, and store the
  one-time recovery codes offline.
- Keep the audit log append-only: do not grant admin users write access to
  `AuditLog`.
- Run `python manage.py check --deploy` and the test suite in CI.
- Rotate any bootstrap passwords created with `create_default_admin --force`.

## Mobile number sign-in

- Mobile numbers are normalised to digits, stored uniquely, and looked up by
  full number or national number. A missing or ambiguous number falls through
  to the same generic credential error as a wrong username/password, so the
  login endpoint does not reveal which numbers are registered.
- Users can add, replace, or clear their own number from **profile → Security**;
  college registration can capture the administrator's number at creation.
- Mobile login goes through the same throttle, inactive-college check, and 2FA
  challenge as username login.

## Two-factor authentication

- Enrollment is per user: the API never returns a TOTP secret after the setup
  response, and recovery codes are stored only as password hashes.
- A successful password check for a 2FA user returns a signed challenge valid
  for five minutes and bound to the user's current password hash. It yields no
  JWTs until `/api/auth/2fa/verify/` succeeds.
- Verification codes are accepted within one 30-second step either side and
  cannot be reused. Recovery codes are single use. Both endpoints are rate
  limited; share a `REDIS_URL` across workers so the limits are global.
- 2FA is currently opt-in; there is no per-role enforcement flag.

## Known limitations

- The browser client stores JWTs in `sessionStorage`; an XSS would expose them.
  Add a strict Content-Security-Policy and consider HttpOnly cookie auth.
- Throttling falls back to per-process memory when `REDIS_URL` is unset.
- The free Render plan uses an expiring database and ephemeral disk.
- The OR-Tools solver is CPU- and memory-heavy; run it on a worker or a
  properly sized service, not a short-lived serverless function.
- When `AI_API_KEY` is unset, AI chat prompts are sent to a keyless public
  endpoint (`AI_FALLBACK_URL`). Messages are not private in that mode; set a
  key, point `AI_BASE_URL` at your own provider, or disable the fallback with
  `AI_KEYLESS_FALLBACK=0` before handling confidential data.
