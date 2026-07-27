# Redesign guest recording and end flow

Keep this artifact compact. Prefer short bullets. Omit or mark `N/A` for fields that do not apply. Do not paste long chat transcripts or full visual artifacts here.

## Goal

Carry the revamped start-screen machine language through Ready, Recording, and End. Keep the guest flow visually continuous while making recording controls concise and obvious.

## Context

- The existing idle screen and coin insertion are approved.
- Transition comparison: `.tasks/2026-07-27-transition-options-mockup.html`.
- The reducer, media streams, recorder, save flow, and five-second reset stay unchanged.
- Guest-facing copy should be minimal. The countdown already communicates the recording limit.
- No screenshot loop is required. The user will review the running UI.

## Decisions

- Use one cream machine shell with the pale sage surround and straight inner frame in every guest state.
- Use the selected vertical shutter transition between guest scenes.
- Two pale-sage panels close from the top and bottom, the scene switches only while fully covered, then the panels reopen.
- Do not geometrically morph the token slot into the camera.
- Ready and Recording share one fixed camera layout so the preview does not move when recording starts.
- Ready includes a prominent speaking-distance check based on sustained microphone level, with `Move a little closer`, `Perfect distance`, and `A little too close` guidance.
- Silence defaults to the neutral `Say something`; `Move a little closer` appears only for detected but quiet speech.
- Ready uses one unified paper composition headed `Before you begin`; remove the `Ready?` heading.
- `Before you begin` is a modest sentence-case display-serif heading, not oversized condensed uppercase.
- The prompt card title is `♥ Idea Bank ♥`.
- Idea Bank copy explicitly frames the prompts as optional starting points, and prompt text uses suggestions rather than direct questions.
- Idea Bank is collapsed by default; prompts are drawn and shown only after the guest explicitly selects `Need an idea?`.
- Recording shows the locked prompt set only when the guest opened Idea Bank on Ready.
- Replace `Different ideas` with the clearer `More inspiration`.
- Microphone check and Start recording complete the card in that order.
- Lucide React supplies the heart, refresh, and video icons; Start recording has no arrow.
- Ready shows three unique prompts randomly drawn from a larger pool; `Different ideas` reshuffles them before recording.
- The selected prompts lock at recording start and remain visible throughout Recording.
- Microphone guidance is advisory and never blocks recording.
- Recording shows only a compact REC state, one large countdown, microphone level, and Finish.
- End shows Message saved, Thank you, Next guest, and the reset countdown.
- Guest-screen text is unselectable.

## Acceptance Criteria

- Start-to-Ready, Recording-to-End, and End-to-Start use the visible vertical shutter.
- The outgoing scene remains visible until the shutter fully covers it.
- The incoming scene is mounted while covered and appears only as the shutter reopens.
- The outer shell does not visibly jump, fade out, or re-enter across guest states.
- Ready and Recording use the same camera dimensions and crop.
- Ready gives visible, stable speaking-distance feedback without claiming microphone setup state.
- Ready reads as one intentional card rather than separate floating controls.
- `Before you begin` is the first element and Start recording is the strongest final action.
- Guests are not told or visually pressured to answer the prompts.
- Guests who know what to say can proceed directly to recording without seeing any prompt text.
- Each guest session receives three unique prompts.
- Prompt reshuffling is available only on Ready; Recording preserves the selected set without animation or editing.
- The Recording microphone meter is larger and easier to read than the current compact five-bar treatment.
- Recording has exactly one visible countdown and no maximum-duration explanation.
- End visually matches Start and confirms save/reset without extra instructional copy.
- Reduced-motion users get an immediate, usable state change.
- Existing recording and reset behavior remains intact.

## Implementation Plan

1. Replace the paper dissolve with a top-and-bottom pale-sage shutter.
2. Coordinate guest state updates at the fully covered midpoint.
3. Add session-scoped prompt selection and a shared prompt card across Ready and Recording.
4. Add stable speaking-distance guidance on Ready and improve the Recording meter.
5. Preserve the stable Ready-to-Recording layout and immediate reduced-motion behavior.
6. Run typecheck, lint, tests, and packaging.

## Task Contract

- Scope: Guest Start-to-Ready transition, Ready, Recording, End, and guest reset transition.
- Out of scope: Setup, recording format, device handling, persistence, and reducer semantics.
- Files or areas likely to change: `src/renderer/App.tsx`, Ready/Recording/microphone components, shared guest UI components, prompt selection utility and tests, and `src/renderer/index.css`.
- Interfaces or behavior contracts: Screen props and recorder callbacks remain compatible.
- Risks and edge cases: Prevent double activation during the shutter, clear timers safely, avoid flickering audio guidance, never treat loudness as an exact distance measurement, reduced motion, short displays, and 4:3 kiosk layouts.
- Open questions: N/A.

## Verification Plan

- `npm run typecheck`
- `npm run lint`
- Unit-test unique prompt selection and session locking behavior where practical.
- `npm test`
- `npm run package`
- User visual review of Start -> Ready -> Recording -> End -> Start.

## Status

Implemented. Awaiting user visual review.

## Handoff Notes

- Next exact step: User reviews the collapsed and revealed Idea Bank states at the kiosk aspect ratio.
- Files changed: `package.json`; `package-lock.json`; `src/renderer/App.tsx`; `src/renderer/recording-prompts.ts`; `src/renderer/recording-prompts.test.ts`; Ready, Recording, prompts, microphone, camera layout, idle, end, and shell components; `src/renderer/index.css`.
- Commands run: `work-context`; `task-init`; `task-ready`; Lavish transition comparison; `npm view lucide-react`; `npm install lucide-react@1.27.0`; `npm run typecheck`; `npm run lint`; `npm test`; `npm run package`; `git diff --check`.
- Errors encountered: Initial prompt-pool test assertion was too narrowly typed; corrected with typed sets.
- Verification evidence: Typecheck, lint, all 9 tests, production Vite bundle, Linux packaging, and diff whitespace checks pass. Prompt draw tests cover uniqueness and reshuffle exclusion.
