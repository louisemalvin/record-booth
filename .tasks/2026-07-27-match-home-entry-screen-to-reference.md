# Match home entry screen to reference

Keep this artifact compact. Prefer short bullets. Omit or mark `N/A` for fields that do not apply. Do not paste long chat transcripts or full visual artifacts here.

## Goal

Rebuild the guest home entry screen to closely match `ref.png`: an inset cream wedding-card machine on a deep green surround, with a split title and token-slot composition. Make the token interaction feel physical while preserving the one-click transition into the existing guest flow.

## Context

- `ref.png` is the visual authority even though the request called it `ref.jpg`.
- Only the idle/home entry screen changes. Recording, media, kiosk, and saving behavior stay intact.
- The renderer stays browser-only and all visuals must package offline.

## Decisions

- Compose the screen from dedicated decorative-frame and token-machine components.
- Build ornaments, coin details, and slot from semantic HTML, inline SVG, and CSS.
- Use the existing warm paper, moss, amber, local fonts, and grain system.
- Token motion includes a quiet idle wobble/shimmer plus a click sequence that turns the coin edge-on, accelerates it into the slot, and reacts at the slot.
- Respect `prefers-reduced-motion` and retain keyboard/focus behavior.

## Acceptance Criteria

- Home screen closely matches the reference structure, typography, palette, border treatment, botanical corners, split divider, copy, token, and slot.
- The token is the sole start control and calls `onStart` exactly once after its insertion sequence.
- Repeated activation is blocked during insertion.
- Motion feels mechanical without being continuously distracting and is removed for reduced-motion users.
- Layout fits 1920x1080, 1440x900, and 1024x768 without document overflow.
- Existing tests, lint, typecheck, and packaging remain green.

## Implementation Plan

1. Add reusable ornamental-frame and token-machine components.
2. Recompose `IdleScreen` around the reference layout and remove the unrelated mode/time readouts.
3. Replace idle-specific CSS with the framed responsive composition and physical token animation.
4. Render representative viewport screenshots and tune against `ref.png`.
5. Run automated and package verification.

## Task Contract

- Scope: Guest idle/home JSX, idle-only components, styling, interaction timing, and focused verification.
- Out of scope: Other screens, settings/data schema, recording flow, main/preload IPC, and event-detail configuration.
- Files or areas likely to change: `src/renderer/components/IdleScreen.tsx`, new `src/renderer/components/idle/**`, `src/renderer/index.css`, `src/renderer/App.tsx`, and this artifact.
- Interfaces or behavior contracts: `onStart` still begins the session once; only its visual delay changes.
- Risks and edge cases: 4:3 height constraints, transform geometry into the slot, double activation, reduced motion, and focus visibility.
- Open questions: N/A.

## Verification Plan

- `npm test`
- `npm run lint`
- `npm run typecheck`
- `npm run package`
- `git diff --check`
- Screenshot comparison at 1920x1080, 1440x900, and 1024x768.
- Manual token click and reduced-motion contract checks.

## Status

Complete.

## Handoff Notes

- Next exact step: Review the final idle screen once on the event kiosk display.
- Files changed: `src/renderer/App.tsx`, `src/renderer/components/IdleScreen.tsx`, new `src/renderer/components/idle/**`, `src/renderer/index.css`, and this artifact.
- Commands run: `work-context`, `task-init`, `task-ready`, Vite/Electron screenshot harness, `npm test`, `npm run lint`, `npm run typecheck`, `npm run package`, `git diff --check`.
- Errors encountered: No product errors. Offscreen Electron emitted non-blocking Wayland/Vulkan color-management warnings; Forge retained its existing `inlineDynamicImports` deprecation warning.
- Verification evidence:
  - Rendered comparisons passed at 1920x1080, 1440x900, and 1024x768 with no overflow.
  - Mid-insertion capture showed the coin edge-on and aligned over the reacting slot.
  - A scripted rapid double click produced one start callback.
  - Reduced-motion activation produced one immediate start callback.
  - 3 test files and 7 tests pass; lint, typecheck, packaging, and whitespace checks pass.
