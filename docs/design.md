# Guest UI Design System

## Authority

This document is the canonical visual direction for the record-booth guest UI.

- Visual family: Quiet Keepsake
- Palette source: `/home/ltanaka/github/camera-project/app/styles/tokens.css`
- Shared colour guidance: `/home/ltanaka/github/camera-project/docs/design.md`
- Scope: colour only. Existing record-booth composition, typography, spacing, shape, motion, copy, and behavior remain independently defined.

## Colour Roles

Guest components consume semantic roles from `src/renderer/index.css`. Components must not introduce independent hex palettes.

| Record booth token | Quiet Keepsake role | Use |
| --- | --- | --- |
| `--color-canvas` | Canvas | Warm ivory page background |
| `--color-paper` | Paper | Main warm surface |
| `--color-paper-muted` | Paper muted | Quiet secondary surface |
| `--color-paper-strong` | Surface strong | Frames and stronger paper structure |
| `--color-control*` | Control surfaces | Interactive paper states |
| `--color-ink` | Charcoal ink | Primary text |
| `--color-ink-muted` | Muted ink | Helper text and inactive controls |
| `--color-ink-inverse` | Inverse ink | Text on dark or moss fills |
| `--color-border*` | Structure | Dividers, frames, and control boundaries |
| `--color-moss*` | Sage and moss | Primary actions, selected controls, and green structure |
| `--color-amber*` | Amber | Small highlights and status accents |
| `--color-danger*` | Danger | Errors only |
| `--color-focus` | Focus | Keyboard focus rings |
| `--color-camera*` | Sage shell | Camera and identity surfaces |
| `--color-viewfinder*` | Viewfinder | Preview surround and aperture |

The base values match camera-project's Quiet Keepsake tokens one-to-one. Record-booth-specific materials, including the booth surround and token, must derive from these semantic roles with `var()` or `color-mix()`.

## Usage Rules

- Pale sage is the dominant large-area colour and fills the outer booth surround.
- Warm ivory and paper tones carry the main machine surface.
- Charcoal is the default copy colour on ivory.
- Moss is the default structural and primary-action colour.
- Pale sage also carries camera and identity surfaces.
- Amber is restrained to the insertion token, ornaments, recording state, and focus details. It is not a general button colour.
- The dark viewfinder colour is reserved for the camera aperture, preview surround, and translucent camera overlays.
- Danger colours are used only for error states.
- Grain and depth may alter opacity, but their colour must remain derived from the semantic palette.

## Change Boundary

Colour alignment must not change layout, typography, spacing, radii, motion, copy, component structure, or application behavior. Any future change to those properties requires its own explicit design direction.
