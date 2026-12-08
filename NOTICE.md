# NOTICE — VexaBoard Attribution & License Statement

## Upstream Project

**VexaBoard** is an independent, open-source derivative project based on **OpenMAIC**:

- Upstream repository: https://github.com/THU-MAIC/OpenMAIC
- Upstream copyright: Copyright (c) 2026 THU-MAIC
- Upstream license: MIT License (preserved verbatim in [LICENSE](./LICENSE))

**No Official Affiliation or Endorsement:** VexaBoard is maintained independently and is **not** an official OpenMAIC or Tsinghua University (THU-MAIC) project, nor is it endorsed by or affiliated with THU-MAIC.

## License for VexaBoard-Authored Changes

All original VexaBoard additions, brand assets, authentication/security modules, documentation, and modifications are licensed under the **MIT License**:

> Copyright (c) 2026 VexaBoard Contributors

All upstream copyright notices, component-specific licenses (including the **LGPL-3.0-or-later** license of `packages/mathml2omml`), and third-party font/asset notices remain in full effect. See [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) for the complete inventory.

## Summary of Local Changes from Upstream OpenMAIC

1. **Product Identity & Localization (`pt-BR`-first)**:
   - Created original VexaBoard vector/raster logos, marks, favicons, manifest, and social preview assets (`public/vexaboard-*`, `app/icon.svg`, `app/apple-icon.png`, `app/favicon.ico`, `app/manifest.ts`).
   - Updated central brand config (`lib/brand/brand-config.ts`), metadata (`app/layout.tsx`), UI surfaces, and all 12 locale bundles with `pt-BR` as the default fallback locale while preserving all existing locale keys and internal `@openmaic/*` package identifiers.
2. **Multi-Account Authentication & Deployment Modes**:
   - Implemented standards-based OIDC Authorization Code + PKCE (`S256`) + `state` + `nonce` login, PostgreSQL-backed revocable sessions (`vexaboard_auth_sessions`), logout revocation, and optional Bearer JWT verification under `lib/server/identity/host/`, registered via `configureOwnerAuthentication` in `instrumentation.ts` with `anonymousFallback: false` in public mode.
   - Added explicit deployment mode validation (`VEXABOARD_DEPLOYMENT_MODE=public|personal|shared-team|anonymous-dev`) so public deployments never silently run as a shared owner.
3. **Server-Boundary Per-Account Data Isolation & Abuse Controls**:
   - Enforced strict owner-or-public read authorization across private courses, scenes, stage metadata, stage status, committed assets, classroom media, and usage logs so signed-in accounts cannot read, modify, delete, or infer each other's private records or assets.
   - Hardened stateless AI, PDF, proxy, and verification API routes to fail closed (`401`) on missing, invalid, expired, or revoked credentials and added bounded per-owner rate limits, upload size caps, and course/daily-run quotas.
4. **BYOK Cost Guardrails & Operations**:
   - Added startup guardrails preventing accidental operator-funded provider keys in public BYOK mode without explicit opt-in, hardened `/api/health` with PostgreSQL readiness checks, added production Docker Compose (`docker-compose.prod.yml`), backup/restore scripts (`scripts/backup-vexaboard.sh`, `scripts/restore-vexaboard.sh`), CI workflow (`.github/workflows/ci.yml`), and operations documentation.
