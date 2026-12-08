# VexaBoard — implementation handoff

## Goal

Turn this OpenMAIC codebase into **VexaBoard**, an independently branded, open-source portal for creating and managing AI-supported interactive classrooms. Reuse the existing application and persistence features; make focused changes that preserve upstream functionality and make the VexaBoard identity clear.

This document is an execution brief for an implementation agent. Inspect the current code before editing, follow `AGENTS.md`, preserve unrelated user changes, and do not replace the application wholesale.

## Product assumptions for the first release

- VexaBoard is primarily a Portuguese (Brazil) product. Keep the existing locale system and other translations working; use the existing `pt-BR` resources as the base for VexaBoard-specific copy.
- The first open-source release is self-hostable. For AI providers, use a bring-your-own-key model unless a later product decision adds accounts, billing, and spend controls for centrally paid usage.
- A public, multi-user VexaBoard requires real account authentication and per-account data ownership. Do not treat the current shared `ACCESS_CODE` as user login.
- Keep established internal API, database, package, and environment identifiers where renaming is not needed for the user-facing brand. Do not perform a global `OpenMAIC` string replacement.

## Repository facts to preserve

- The root project currently has no Git commits or configured remote; its source files appear as untracked. Inspect `git status` before implementation and do not discard or bulk-stage files. Establishing a separate VexaBoard remote is a repository setup task; do not push or publish without explicit authorization.
- Runtime used during handoff: development server at `http://localhost:3000`, PostgreSQL container on host port `5433` because `5432` was occupied. `.env.local` contains local settings and must stay untracked.
- Existing brand configuration is centralized in `lib/brand/brand-config.ts`. The document title and description are in `app/layout.tsx`; there are also direct brand references in `app/classic-home.tsx` and `components/scene-renderers/pbl/v2/workspace.tsx`.
- The root `LICENSE` is MIT, copyright THU-MAIC. Preserve that license and copyright notice for upstream code. `packages/mathml2omml` has its own LGPL-3.0-or-later license. Preserve component-specific terms and audit third-party assets and dependencies before redistribution. Do not present VexaBoard as an official OpenMAIC project or imply endorsement.
- `instrumentation.ts` documents the host extension point `configureOwnerAuthentication`; identity resolution lives under `lib/server/identity/`. Read `packages/docs/content/docs/hosting.mdx` and `SECURITY.md` before implementing public accounts.
- The repo already has i18n key checks, unit tests, e2e tests, and build scripts. Use these after relevant implementation changes.

## Implementation phases

### 1. Establish VexaBoard product identity

1. Create VexaBoard logo and square mark assets; do not reuse OpenMAIC artwork as VexaBoard branding.
2. Update `DEFAULT_BRAND` in `lib/brand/brand-config.ts`, including product name, short name, logo paths, mark path, and theme color.
3. Update `app/layout.tsx` metadata and inspect home, workspace rail, mobile bar, course/player chrome, PBL surfaces, favicon, manifest, and social preview metadata for visible upstream branding.
4. Replace user-facing OpenMAIC names, descriptions, links, and attribution copy in the UI. Preserve technical identifiers and upstream credits where they are not user-facing branding.
5. Make VexaBoard-specific copy natural in `pt-BR`; preserve every existing locale key and run `pnpm check:i18n-keys`.
6. Update root `README.md` and setup/deployment docs to describe VexaBoard, its purpose, supported features, setup, configuration, contribution process, and relationship to upstream. Keep upstream attribution and license information visible.

**Acceptance:** Fresh install and browser UI consistently say VexaBoard, use VexaBoard assets, and contain no misleading claim of official OpenMAIC affiliation. Internal package imports such as `@openmaic/*` continue working.

### 2. Make the public portal safe for multiple accounts

1. Define the initial account/authentication approach. Prefer a standards-based OIDC integration that can be self-hosted/configured, rather than trusting arbitrary identity headers.
2. Implement it through the supported owner-auth extension points, registering the method from `instrumentation.ts` with `configureOwnerAuthentication`.
3. Map each verified account to a stable, non-reassignable owner ID. Disable anonymous fallback for the public multi-user deployment and configure owner-cookie pre-minting consistently with the selected auth method.
4. Review every data path that reads or writes courses, chats, generated media, materials, folders, skills, sandboxes, export jobs, and settings. Ensure account ownership is enforced at the server boundary, including reads, deletes, background jobs, and asset downloads.
5. Keep a single-owner local/self-hosted mode available for development and personal installations. Make deployment modes explicit; never silently run a public deployment as one shared owner.
6. Add rate limits, upload limits, generation concurrency/quotas, and abuse controls appropriate to the chosen deployment. Leave billable sandbox and video-rendering capabilities disabled unless the operator configures limits and isolation.

**Acceptance:** Two signed-in test accounts cannot list, read, modify, delete, export, or infer each other's private records or assets. Missing, invalid, expired, and revoked credentials fail closed on protected routes. `ACCESS_CODE` remains documented only as an optional shared gate, not as account authentication.

### 3. Define provider-key and cost behavior

1. Document BYOK setup and which provider slots are needed for chat/class generation. Keep provider credentials server-side or in the existing encrypted settings flow; never expose server secrets in client bundles or logs.
2. Ensure workspace/provider settings are scoped to the authenticated owner where the product allows per-user keys. Do not let one account's key or model configuration be used by another account.
3. If the operator will pay for model usage, treat that as a separate product phase: add per-account quotas, rate limits, spend visibility, abuse response, and billing before enabling operator-funded keys publicly.
4. Document optional image, speech, web search, video, and sandbox providers separately. Do not make optional integrations a requirement for the basic portal.

**Acceptance:** A new self-hosted deployment can start with PostgreSQL and no optional media services; a user can configure an allowed provider and generate a classroom without entering secrets into source files.

### 4. Licensing, attribution, and open-source project setup

1. Keep the upstream MIT license and copyright notice. Add a VexaBoard attribution/third-party notices document that identifies upstream source and describes local changes.
2. Preserve `packages/mathml2omml/LICENSE` and its LGPL terms. Inventory licenses for bundled assets, fonts, icons, vendored code, and runtime dependencies; include required notices and source/offer obligations for any component that requires them.
3. Choose and document the license for VexaBoard-authored changes. Do not remove upstream notices or claim the entire repository is solely VexaBoard-authored.
4. Prepare a dedicated VexaBoard repository with clear `origin`/`upstream` roles and a clean first commit. Exclude `.env.local`, credentials, generated build output, and database data. Do not publish until the owner reviews and authorizes the repository and release.
5. Replace project-facing OpenMAIC contribution and support links with VexaBoard links while retaining historical upstream attribution where appropriate.

**Acceptance:** The public repository explains its upstream origin, preserves all applicable notices, contains no credentials, and has documented contribution and vulnerability-reporting paths.

### 5. Deployment and operations

1. Provide a reproducible production deployment using the existing Docker build/Compose foundation or a documented equivalent. Keep development configuration separate from production configuration.
2. Require persistent PostgreSQL storage, durable application data/instance secret, TLS behind a correctly configured proxy, strong deployment secrets, and tested backup/restore procedures.
3. Configure production host/origin settings, health checks, shutdown behavior, resource limits, log redaction, and database migrations. Do not publish the development server as the production service.
4. Document setup from a clean checkout, supported Node/pnpm versions, provider configuration, database setup, upgrades, backups, and recovery.
5. Add CI for install, i18n checks, lint/type/build checks, and targeted tests. Never run migrations that destroy existing course data; test upgrades against a copy of an existing database.

**Acceptance:** Another operator can deploy from the documentation, create two accounts, generate a classroom with their own provider key, restart without losing data or encryption keys, and restore a backup in a documented procedure.

## Verification checklist

- `pnpm check:i18n-keys`
- `pnpm lint`
- `pnpm test` plus focused ownership/authentication and persistence tests
- `pnpm build`
- E2E: sign in/out, account recovery/session expiry, create/read/update/delete course, upload/material library, generation, export, and cross-account isolation
- Clean deployment smoke check: PostgreSQL readiness, no configured AI provider, configured BYOK provider, restart persistence, health check, and backup restore
- License/attribution scan and secret scan before publishing

Use the repository's supported scripts and inspect failures. Do not weaken security assertions or skip failing checks to obtain a green run.

## Out of scope unless separately approved

- Rewriting the generation engine, course formats, persistence schema, or `@openmaic/*` package names solely for branding.
- Building a proprietary billing system or centrally subsidizing model/API usage.
- Enabling public sandboxes or video rendering without an explicit threat, quota, and infrastructure review.
- Publishing a public repository, domain, or production service without owner authorization.
