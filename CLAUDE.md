# barberpilot-control

## Golden rule (owner, non-negotiable)

Multi-tenant first: every feature must work for any tenant, never only for Salón Men. Nothing tenant-specific is hardcoded (no tenant ids, names, phone numbers, URLs or business rules in code); everything lives in per-tenant configuration editable from the panel's Administración tab by that tenant's admin. Every feature has a per-tenant on/off switch, off by default for new tenants. Features will later be grouped into modules enabled per tenant. Any change that violates this must be flagged before writing code. Tenant isolation is tested for every new endpoint.

One deployment per client: each business has its own server and its own database. No data is shared across clients, and nothing client-specific is hardcoded. Tenant isolation inside a deployment is still enforced and tested as a second barrier.
