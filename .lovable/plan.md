## Goal

Move verification activation from per-corporate to a global setting, restrict each Company Type to exactly one active verification flow, and rename "Vertical" → "Company Type" across the UI. Keep the app's UI terminology neutral (no "KYB") per the standing rule.

## Changes

### 1. Global verification toggle (Settings)
- Add `verificationEnabled: boolean` to the store (persisted, default `true`).
- On `settings/verification-flows`, add a prominent toggle: **Verification: Active / Inactive**.
  - When Inactive: every new corporate is created with `verificationStatus = "Verification Not Required"`; the "Verify" CTA is hidden on corporate list/detail; inline verify on connection creation is skipped.
  - When Active: normal flow.

### 2. One active flow per Company Type
- Add `active: boolean` to `VerificationFlow`.
- Constrain each flow to a single Company Type (change `verticals: Vertical[]` → `companyType: Vertical`). Existing seed flows migrate to a single type each.
- Enforce invariant on save/toggle: activating a flow for a Company Type automatically deactivates any other flow for that same type.
- Flows list card gains an **Active** badge + toggle. Delete still allowed. New flow modal defaults to Active (and flips the previous active flow off).
- Corporate creation no longer asks the user to pick a flow — the active flow for the selected Company Type is used automatically. If no active flow exists for that type, verification is skipped with an inline notice ("No active verification flow for {type}. Configure one in Settings.").

### 3. Rename "Vertical" → "Company Type" (UI only)
- All labels, headings, placeholders, empty states, and helper text updated. Internal type name `Vertical` stays to avoid a wide type churn; only user-facing strings change.
- Affected surfaces: Settings > Verification Flows, New Corporate, Verification Details, Corporates list column, Connections new (inline corporate form), New Connection.

### 4. Downstream cleanup
- Remove per-corporate "Do you want to verify?" toggle from `corporates/new` and `connections/new` — decision is now derived from global toggle + active flow presence.
- `corporates/$id/verify` route: if global toggle off OR no active flow for the corporate's Company Type, show a disabled state with a link back to Settings.

## Technical Notes

- `src/lib/types.ts`: `VerificationFlow` gains `active: boolean`; `verticals: Vertical[]` → `companyType: Vertical`.
- `src/lib/store.ts`: add `verificationEnabled`, `setVerificationEnabled`, `setFlowActive(id)` (single-active-per-type enforcement). Bump persist key to `hypersync-verification-v4` to avoid stale shape.
- `src/routes/settings.verification-flows.tsx`: global toggle header + Active toggle on cards + modal changes.
- `src/routes/corporates.new.tsx`, `src/routes/corporates.verify-details.tsx`, `src/routes/connections.new.tsx`: drop flow picker + verify toggle; resolve flow via `flows.find(f => f.active && f.companyType === selectedType)`.
- `src/routes/corporates.$id/verify.tsx`: guard on global toggle + active flow.
- Update `/mnt/documents/PROJECT_FLOW.md` to reflect the new model.
