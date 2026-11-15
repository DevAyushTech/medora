# Birthday Space — Pooja × Ayush Couple Space

This feature adds a private two-person companion area to the existing Birthday Space. It does not replace the account owner's private birthday letter, release gate, or personal gallery.

## Database rollout

Apply the MEDORA migrations in timestamp order:

1. `20261115000008_couple_space.sql` — couple-space tables and member-scoped RLS.
2. `20261115000009_couple_realtime.sql` — Realtime publication for shared hearts and memories.
3. `20261115000010_couple_space_hardening_and_photos.sql` — non-recursive membership policy, SECURITY INVOKER membership helper, and private photo bucket/policies.

The helper function lives in the existing `medora_private` schema created by migration `20261011000005_private_birthday.sql`.

## Provision exactly the intended two accounts

1. Create or confirm both users in Supabase Auth.
2. In the MEDORA Supabase SQL Editor, open `supabase/couple-space-provision.example.sql`.
3. Replace the two `null` UUID placeholders with the verified `auth.users.id` values for Ayush and Pooja.
4. Run the script as the project owner. It rejects missing, identical, or already-assigned accounts.
5. Do not commit a filled-in provisioning script or put account UUIDs in frontend configuration.

Browser clients cannot create couple spaces or add members. Membership is intentionally provisioned out of band.

## Photo storage

- Bucket: `couple-memory-photos`
- Private bucket; no public object URLs.
- Accepted content types: JPEG, PNG, WebP.
- Maximum object size: 10 MiB.
- Object path: `<couple-space-uuid>/<random-uuid>.<jpg|png|webp>`.
- The Storage RLS policies call the same caller-scoped membership helper as the shared database tables.
- The UI obtains short-lived signed URLs after verifying the signed-in account's membership.

## Realtime

The browser subscribes only to INSERT events for the current couple-space UUID on `couple_hearts`, `couple_memories`, and `couple_countdowns`. Table RLS remains the authorization boundary. Realtime is enabled for all three shared event tables by migration 09, including countdowns.

## Verification before production

- Run `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:db`, `npm run format:check`, `npm audit --audit-level=high`, and `npm run build`.
- Apply the three couple-space migrations to a disposable MEDORA staging database first.
- Test Ayush and Pooja in separate browser sessions: both should see the same memories, countdowns, and incoming hearts.
- Test an unrelated authenticated user: reads and writes to couple tables and photo objects must be denied.
- Verify signed photo URLs expire and are reissued after a reload.
- Re-run the existing Birthday Space release and personal-gallery tests to confirm those owner-only paths remain unchanged.

The two-member/stranger access regression is exercised by `tests/security/couple-space.mjs` and the expanded private-table inventory in `tests/security/table-isolation.mjs`; both run under `npm run test:db`.
