# UI quality and validation

## TypeScript and maintainability

- Use the configured TypeScript checks; avoid `any`, unsafe assertions, duplicated code, and unused imports.
- Prefer clear names and small, focused components. Avoid deeply nested conditional UI; extract named components or derive explicit UI states when that improves clarity.
- Use route-level lazy loading and code splitting for substantial features; provide loading fallbacks and avoid fragmenting small components.
- Add memoization only when there is an evidenced rendering or computation benefit.

## Accessibility and interaction

- Use semantic HTML, labels for form controls, keyboard-operable interactions, and visible focus indicators.
- Prefer the existing Radix-based UI primitives for dialogs, menus, tabs, and other complex interactions; preserve their accessibility behavior.
- Provide useful alternative text for informative images and empty alternative text for decorative images.
- Ensure asynchronous and failure states are perceivable, not communicated only by color or transient console output.

## Errors and user feedback

- Handle request and playback failures explicitly, with actionable or understandable feedback where possible.
- Use the existing `sonner` integration for transient notifications when appropriate; do not use toasts as a substitute for persistent inline errors.
- Add an error boundary when it meaningfully contains a failure in a larger UI section; do not add one mechanically to every component.

## Tests and checks

- Add focused tests for non-trivial business logic or UI behavior when a test setup exists or is introduced as part of the task.
- Validate the requested behavior directly, including relevant loading, empty, error, and interaction paths.
- Run `npm run lint` and/or `npm run build` from `frontend/` as relevant to the change. Report failures accurately; do not claim tests ran when no test runner is configured.
