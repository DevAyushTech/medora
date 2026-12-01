# MEDORA production deployment checklist

This repository is a Vite SPA deployed to Cloudflare Pages with Supabase Auth,
PostgreSQL, and private Storage. The existing login route is reachable at
https://medora-bt3.pages.dev/login. The owner confirms the Pages environment variables
were already configured. The latest Pages deployment commit has not been independently
verified from this workspace; no Cloudflare credentials or authenticated Wrangler
session are available here. The hosted Supabase staging project is `medora-staging`
(`fqmngvqhakllosngfbkc`, Seoul).

The current provider references reviewed for this checklist are:

- [Cloudflare Pages build configuration](https://developers.cloudflare.com/pages/configuration/build-configuration/)
- [Cloudflare Pages headers](https://developers.cloudflare.com/pages/configuration/headers/)
- [Cloudflare Pages serving and SPA behavior](https://developers.cloudflare.com/pages/configuration/serving-pages/)
- [Supabase Auth redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)
- [Supabase database migrations](https://supabase.com/docs/guides/deployment/database-migrations)
- [Supabase Edge Function secrets](https://supabase.com/docs/guides/functions/secrets)
- [Supabase database backups](https://supabase.com/docs/guides/platform/backups)

## Cloudflare Pages

The current repository configuration is:

- Build command: `npm run build`
- Output directory: `dist`
- Node/npm: use Node 24.15.0 or newer and npm 11, matching .nvmrc and package.json engines.
- Frontend variables: `VITE_SUPABASE_URL` and
  `VITE_SUPABASE_PUBLISHABLE_KEY` only.

Keep the existing Cloudflare Pages ↔ GitHub integration and environment variables; do not recreate or overwrite them. Verify the production branch is main, build command is npm run build, and output directory is dist. Do not add the Supabase service-role key, database password, AI provider key, or Edge Function secrets to Pages environment variables.

The Search, Medical Library and 3D Anatomy additions require **no new Cloudflare environment variables**. PubMed and NCBI Bookshelf search use public NCBI E-utilities endpoints; the student's query is sent to NCBI, never their private notes or files. The anatomy viewer's static assets are bundled under public/anatomy (about 20.48 MB total; each GLB model is below 25 MiB). After deployment, verify /anatomy/structures.json, /anatomy/models/skeletal.glb, and /anatomy/draco/draco_decoder.wasm return HTTP 200. The full model bundle must be present in the Pages build output.

`public/_headers` is copied into `dist` and supplies the production browser security
headers. It permits only same-origin scripts, the configured Supabase HTTPS/WebSocket
origins, and signed Supabase image URLs. It uses `style-src 'unsafe-inline'` because
the current React UI uses a small number of inline progress-bar styles. Revisit this
if inline styles are removed. `_headers` does not apply to Pages Functions; this app
does not contain a Pages Function.

`public/_redirects` preserves client-side React Router routes on direct navigation.

After deployment, verify the assigned HTTPS URL manually:

1. Open `/login` in a private browser window.
2. Open a protected `/app` URL while signed out and confirm redirect to `/login`.
3. Check response headers on the HTML response with browser developer tools or `curl`.
4. Sign in only with the provisioned disposable/intended account.
5. Test password recovery using the exact HTTPS origin.
6. Confirm the Supabase Auth redirect allow-list contains the exact origin and callback
   path.

## Supabase release procedure

Use a disposable project first. Apply the migrations in timestamp order:

```bash
supabase link --project-ref <reviewed-project-ref>
supabase db push
```

Review the migration plan and resulting policies before applying to the intended
project. Public registration must remain disabled. Provision the intended account
through the approved Supabase process; never put its password in this repository.

Configure exact Auth Site URL and redirect allow-list entries for the deployed HTTPS
origin and `/auth/callback`. Verify the recovery email sender and SMTP arrangement
before relying on password recovery.

Birthday Space is no longer exposed by the application. Its historical tables and
release-gated policies remain for backward compatibility; do not run the old trusted
birthday setup template or delete existing private records as part of this release.

AI tutor setup is optional. If it is not configured, leave the tutor unavailable. If
it is approved, deploy the `medora-tutor` Edge Function and set its server-only secrets
as documented in `README.md`. Enable `tutor_access` for the intended account through a
trusted SQL session only after reviewing provider terms, retention, model, origin, and
daily limit settings.

The production routing mode is selected with `AI_TUTOR_PROVIDER=groq`. In that mode the
function reads `GROQ_API_KEY` and `GROQ_MODEL` for the primary request and the existing
`AI_TUTOR_API_KEY` and `AI_TUTOR_MODEL` for the OpenRouter fallback. A fallback is
bounded to one attempt, uses the original request reservation, and runs only for
retryable provider failures or invalid generated output. It must not be implemented as
a second quota reservation or a browser-side retry.

Before deployment, check secret names without printing values:

```bash
supabase secrets list --project-ref <reviewed-project-ref>
```

Configure missing values through the Supabase secrets mechanism, then deploy only the
affected function:

```bash
supabase secrets set AI_TUTOR_PROVIDER=groq GROQ_API_KEY=... GROQ_MODEL=... \
  AI_TUTOR_API_KEY=... AI_TUTOR_MODEL=...
supabase functions deploy medora-tutor --project-ref <reviewed-project-ref>
```

Do not claim Groq is active until a real authenticated request confirms the primary
provider path and the corresponding invocation logs show the expected provider outcome.

## Backup and recovery

No backup was created or verified from this workspace. Do not export private data into
Git, Cloudflare Pages, a public URL, or a developer laptop without an approved
access-controlled destination.

Before launch, the owner must confirm the active Supabase plan's backup/PITR/export
features in the current Supabase dashboard and record:

- Backup/PITR retention and region.
- Who can restore or export data.
- Where encrypted exports are stored.
- How Storage objects are included and recovered.
- The restore owner and incident contact.

Perform a restore rehearsal against a disposable project. Verify profiles,
preferences, curriculum, tasks, flashcards, quizzes, private notes, note folders,
workspace file metadata and Storage objects, projects, project folders/documents, and
historical legacy birthday records where present. Re-run the embedded and hosted RLS
tests after the rehearsal. Do not claim a backup exists until the provider dashboard
and a restore test provide evidence.

## Launch stop conditions

Do not launch while any of these remain unresolved:

- No reviewed Supabase project and HTTPS frontend origin.
- Hosted two-user RLS/Storage tests have not run.
- Intended account and Auth redirect configuration are not verified.
- Notes, project folders/documents, file uploads, TUS retries, and Storage RLS have not
  been exercised against the hosted project.
- Backup/PITR and restore procedure are not confirmed.
- AI provider is enabled without reviewed terms, secret configuration, quota, and live
  controlled inference testing.
