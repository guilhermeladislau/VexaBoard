# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Educators, course authors, and learners building and participating in interactive AI-supported multi-agent classrooms. Primarily Brazilian Portuguese (`pt-BR`) speakers, while supporting all 12 built-in locales.

## Product Purpose

VexaBoard is an open-source, self-hostable portal built on the OpenMAIC foundation for creating, managing, editing, and experiencing interactive multi-agent classrooms. Its primary interface is the unified Agent Workbench (`/`), where users prompt an authoring agent alongside live courses, knowledge bases, and conversation history.

## Positioning

Unlike generic single-turn chat interfaces, VexaBoard unifies an authoring workbench, a reusable knowledge base (`@` course and material mentions, `/` skills), folder-organized classroom libraries, and a side-by-side interactive multi-agent classroom player/editor (`Learn` and `Edit` modes) in one self-hostable deployment.

## Operating Context

- Self-hosted personal deployments (`VEXABOARD_DEPLOYMENT_MODE=personal`) with PostgreSQL persistence and BYOK model keys configured via `.env.local` or encrypted settings.
- Public multi-account deployments (`VEXABOARD_DEPLOYMENT_MODE=public`) using standards-based OIDC authentication (`OIDC_*`) and strict per-owner isolation.
- Desktop and mobile responsive browser workflows, supporting light and dark themes.

## Capabilities and Constraints

- Preserve upstream OpenMAIC generation engines, `@openmaic/*` workspace packages, PostgreSQL storage schemas, `data-testid` hooks, and 12-locale i18n parity (`pnpm check:i18n-keys`).
- Preserve existing owner-scoping, upload/rate limits, and OIDC/BYOK security boundaries documented in `VEXABOARD_IMPLEMENTATION.md`.
- Maintain MIT upstream copyright attribution for THU-MAIC alongside VexaBoard attribution in `NOTICE.md` and `THIRD_PARTY_NOTICES.md`.

## Brand Commitments

- Brand name: **VexaBoard** (light and dark architectural board mark + monochrome wordmark).
- Single restrained editorial cobalt accent (`#1d4ed8` light / `#3b82f6` dark) paired with cool-paper/slate neutrals.
- Free of purple/violet AI defaults, decorative blur orbs, multi-color gradient text, or theatrical animation clutter.

## Product Principles

1. **Operate-mode precision:** The Agent Workbench leads directly at `/` (`WorkspaceEntry`) with crisp hierarchy, scannable lists, and fast 150–220ms state transitions.
2. **Portal fidelity:** Preserve the ergonomics and layout discipline of `open.maic.chat` (left collapsible rail, centered launch composer, split chat + classroom panes, full-screen classroom mode).
3. **One restrained palette:** Cool-paper and slate neutrals do the structural work; cobalt blue marks focus, active selection, and primary send actions only.
4. **Honest surface craft:** Explicit transition properties, optical alignment, `tabular-nums` metadata, and real icons rather than emoji or blur-blob fillers.
