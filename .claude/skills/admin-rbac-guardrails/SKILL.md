---
name: admin-rbac-guardrails
description: Use for any admin-only feature. Enforces server-side RBAC (403 for non-admins), CSRF protection, confirmation for high-impact actions, and immutable audit logging.
---

# Admin RBAC guardrails

1. **Server-side check first.** Every admin endpoint verifies the caller's role on the server (session or token claim). Hiding a button in the UI is never the control.
2. **Deny by default.** Missing, unknown, or expired role means `403 Forbidden`, with no data in the body.
3. **CSRF.** State-changing requests need a per-session CSRF token, checked on the server. Use same-site cookies.
4. **Confirmation for high-impact actions.** Any action that changes a live system requires a dry-run preview and a typed confirmation. Read-only analysis does not.
5. **Audit every attempt.** Log `actor_id`, UTC timestamp, action, target, and outcome (`allowed`, `denied`, `failed`, `succeeded`), including denied attempts. Logs are append-only; the app role cannot edit or delete them.
6. **No secrets in logs or responses.** Mask tokens, keys, and personal data.
