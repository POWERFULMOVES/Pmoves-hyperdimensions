# PMOVES.AI Integration Dossier

_Last updated: 2026-04-04_

## Module
- Name: Pmoves-hyperdimensions
- Path: Pmoves-hyperdimensions

## Purpose in PMOVES.AI
- 3D/WebGL visualization for CHIT consciousness data and holographic rendering.

## PMOVES Overlay Surface
- pmoves-integrations/ overlay path (if used): _TBD_
- Compose/profile wiring: _TBD_
- Env/secret inputs: _TBD_
- Auth/JWT requirements: _TBD_

## Contracts and Topics
- NATS subjects (if any): _TBD_
- Supabase schema/tables touched (if any): _TBD_
- MCP endpoints/skills (if any): _TBD_

## Boot Order and Health
- Bring-up dependency order: _TBD_
- Health endpoints: _TBD_
- Smoke targets: _TBD_

## Hardening Notes
- Image pinning / provenance: _TBD_
- Secrets source (*_FILE / vault / GH env): _TBD_
- Network/security policy constraints: _TBD_

## Source Documentation
- Upstream docs entrypoint: README.md
- PMOVES docs index reference: pmoves/docs/SUBMODULE_DOCS_DOSSIER.md

## Owner / Audit
- Owning lane: _TBD_
- Last integration audit run: 2026-04-04


### Local CHIT sonic preview (v1)

In `portal/portal.html`, choose a local beats visual catalog (JSON array of
rows with `sonic_features`) or CHIT CGP v0.2 packet
(`geometry.cgp.v1` event or raw CGP for preview). Audio points only.
The bounded feature projection drives a procedural glyph and a visual replay
of recorded beat times (first 120 seconds); no audio is downloaded or played.
Legacy/missing projections remain selectable without fabricating measurements.

All imports, including signed-looking packets, are explicitly **unverified**.
The feature digest is only an opaque reference. This viewer neither signs nor
publishes CGPs and does not use NATS or credentials for the local file import.
A server-verified, authorized gateway is required before adding live transport.
No physical/health claims are inferred from the signal labels or glyph.

Run `node --test tests/sonic-geometry.test.js` (Node 18+).
The synthetic fixture is shared byte-for-byte with the Creator adapter and was
generated using the PMOVES.AI producer at parent draft PR #3699.

The focused draft-PR contract check uses a GitHub-hosted Linux runner with
read-only permissions, no secrets, and no GPU or media downloads.
