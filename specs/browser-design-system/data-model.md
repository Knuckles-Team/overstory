# OVERSTORY-DESIGN — Data model

Governing spec: [spec.md](spec.md). This spec stores no records. The only declared data is the set of design token roles in `src/index.css`.

## Token roles

| Role group | Names | Rule |
|---|---|---|
| Type | `--text-meta`, `--text-ui`, `--text-body`, `--text-title`, `--text-heading`, `--text-display` | Each name has a `-leading` pair. |
| Spacing | `--space-1`, `--space-2`, `--space-3`, `--space-4`, `--space-6`, `--space-8` | Steps sit on a 4 px grid. |
| Radius | `--radius-control`, `--radius-surface`, `--radius-chrome` | Workspace controls take their radius from these roles. |
| Elevation | `--elevation-0` to `--elevation-3` | Content rests flat and overlays lift. |
| Motion | `--motion-fast`, `--motion-context`, `--motion-panel`, `--motion-exit` | Each duration lies between 150 and 250 ms. |
| Target | `--target-min`, `--target-comfortable` | A coarse pointer raises the minimum to 44 px. |

The roles live in the `:root` block of `src/index.css` and the `.dark` block overrides colour roles only. No second token file exists.
