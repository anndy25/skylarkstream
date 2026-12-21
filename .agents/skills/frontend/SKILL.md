---
name: frontend-development
description: Build and maintain this project's React frontend. Use for frontend features, UI changes, client-side state, routing, forms, and frontend testing.
---

# Frontend development

Follow the existing frontend implementation and project configuration first. Keep changes focused, typed, accessible, and consistent with the patterns already in use. Do not introduce architecture, dependencies, or abstraction solely to match a generic template.

## Load the relevant guidance

Read only the reference(s) needed for the task:

- To locate an existing frontend file or decide where a new file belongs, start with the [frontend folder and file map](references/project-structure.md).
- For dependency choices or commands, see [stack-and-dependencies.md](references/stack-and-dependencies.md).
- For shared client state and Zustand store implementation, see [zustand-store.md](references/zustand-store.md).
- For Tailwind utilities, theme colors, and `cn()`, see [tailwind-styling.md](references/tailwind-styling.md).
- For API integration, forms, routing, or stream playback, see [data-and-runtime.md](references/data-and-runtime.md).
- For accessibility, errors, performance, or validation, see [quality.md](references/quality.md).

For cross-cutting features, consult more than one reference. Do not load all references for a narrow change.

## Project-specific priorities

1. Preserve existing behavior and follow patterns already established in `frontend/src`.
2. Do not use sibling-relative or parent-relative imports (for example, `./Component` or `../lib/utils`) in frontend code. Use the configured `@` path alias instead (for example, `@/components/Component` or `@/lib/utils`).
3. Keep feature-specific code together; promote code to shared folders only when it is genuinely reused.
4. Keep UI, business logic, service integration, and form state understandable and independently testable, without forcing a fixed hook-per-component structure.
5. Treat `docs/TASK.md`, `docs/REQUIREMENTS.md`, `docs/IMPLEMENTATION_PLAN.md`, and `docs/ARCHITECTURE.md` as authoritative when populated. Discuss conflicts before changing an agreed plan or architecture.
6. Before finishing, run the smallest relevant validation command from the frontend package and report any checks that could not be run.
