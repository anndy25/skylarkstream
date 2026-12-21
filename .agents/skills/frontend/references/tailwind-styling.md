# Tailwind CSS styling guidelines

Use the configured Tailwind utilities and theme as the source of truth for frontend styling. Keep these instructions separate from state, routing, and API guidance.

## Utility classes and sizing

- Prefer Tailwind's predefined spacing, width, height, typography, and layout utilities (`gap-*`, `p-*`, `w-full`, `max-w-*`, grid/flex utilities, and responsive variants).
- Avoid arbitrary values such as `w-[...]`, `h-[...]`, `p-[...]`, custom pixel numbers, and inline pixel styles. Choose the closest design-system utility or extend the theme when a repeatable value is missing.
- Avoid building class names dynamically from partial strings (for example, `` `w-${size}` ``); Tailwind cannot reliably detect generated class names. Use complete utility names and compose conditional classes with `cn()`.
- Use inline styles only when a value genuinely comes from runtime data or measurement and cannot be expressed as a design token; keep such cases narrow and explain why they are necessary.

## Theme colors

- Define custom colors in `frontend/tailwind.config.js` (and the corresponding CSS variables in `frontend/src/index.css` when the configured semantic tokens use CSS variables). Do not add arbitrary inline or one-off color values to components.
- For theme palettes such as `primary`, `secondary`, and `warning`, provide a consistent tonal scale with steps `50`, `100`, `200`, `300`, `400`, `500`, `600`, `700`, `800`, `900`, and `950`. Use approved design values; do not invent brand colors.
- Reuse configured theme tokens throughout components. Use semantic roles (for example, `primary`, `warning`, `destructive`, and `muted`) consistently instead of duplicating equivalent colors under feature-specific names.
- Preserve existing theme variables and component variants. Extend the theme centrally when a genuinely new color or sizing token is needed.

## Conditional classes

- Use the project's helper in `frontend/src/lib/utils.ts` to compose conditional or caller-provided Tailwind classes:

  ```tsx
  import { cn } from '@/lib/utils'

  <div className={cn('rounded-md p-4', isActive && 'bg-primary text-primary-foreground', className)} />
  ```

- Prefer existing shared UI primitives and their variants over repeating long class strings.
