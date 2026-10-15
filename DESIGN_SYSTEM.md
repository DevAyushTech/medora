# MEDORA design system

MEDORA uses a quiet clinical visual language: warm study surfaces, deep navy
structure, and restrained teal emphasis. The system is intended to keep the
application credible and comfortable during long study sessions rather than make
every screen feel like a dashboard.

## Foundations

| Token           | Value     | Use                                          |
| --------------- | --------- | -------------------------------------------- |
| `clinical-navy` | `#102c3a` | Primary headings, structure, primary actions |
| `warm-ivory`    | `#f5f3ed` | Application background                       |
| `medical-sage`  | `#d7e9e3` | Secondary action and selected-state surfaces |
| `muted-teal`    | `#4e817d` | Progress, links, meaningful emphasis         |
| `soft-teal`     | `#e8f2ef` | Advisory and selected content surfaces       |
| `ink`           | `#24353b` | Body text                                    |
| `ink-muted`     | `#52636a` | Supporting text and metadata                 |
| `border`        | `#d9e0dd` | Quiet dividers and field borders             |

The tokens live in `src/styles/index.css` and are consumed through the existing
Tailwind theme. Use semantic tokens instead of introducing page-specific colors.

## Typography and layout

- Use the serif display face only for high-level page moments; use the sans face
  for controls, data, and study content.
- Keep readable text at `max-w-prose` or a comparable width.
- Use `PageHeading compact` for focused editors, review sessions, quiz results,
  and history pages. Reserve the larger heading treatment for workspace entry
  points.
- Use the existing spacing scale and `gap-4`/`gap-6` as the normal rhythm. Avoid
  stacking multiple large rounded containers when a divider or disclosure is enough.
- Cards use a thin semantic border and restrained shadow. Shadows should establish
  hierarchy, not create floating decorative panels.

## Interaction rules

- Primary actions are deep navy; secondary actions use sage; ghost actions are
  reserved for low-risk contextual actions.
- Interactive controls use at least a 44px touch target where practical.
- Every destructive action uses `ConfirmDialog` and restores focus to its opener.
- Loading, saved, retry, and error states must be visible and must not claim success
  before the underlying operation completes.
- Refreshes should retain already loaded content and show an inline update state.
- AI-generated content is always reviewable before persistence; retrying generation
  is explicit and may consume another quota unit.

## Responsive behavior

- The authenticated shell uses grouped desktop navigation and a disclosure menu on
  small screens. Routes remain unchanged.
- Long learner-authored or AI-authored text uses wrapping and `min-w-0` in flex and
  grid children.
- Pages include `safe-area-bottom` padding for mobile browser chrome and home
  indicators.
- Forms use progressive disclosure when a library or saved content already exists.
- Dialogs and menus must remain usable with keyboard, touch, and a mobile keyboard.

## Accessibility baseline

- Use labelled native controls and associate descriptions/errors with fields.
- Preserve visible `:focus-visible` outlines.
- Move focus to the main landmark after route changes.
- Announce asynchronous loading and saved/error states through status or alert
  regions.
- Provide explicit selected state (`aria-pressed` or equivalent) for selectable
  navigation and curriculum controls.
- Respect `prefers-reduced-motion` and do not rely on color alone for quiz results,
  completion, or safety states.
