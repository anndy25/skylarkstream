# Frontend folder and file map

Use this map before searching the frontend. Paths below are relative to the repository root.

## Files and folders that exist now

| Path | Use it for |
| --- | --- |
| [`frontend/src/main.tsx`](../../../../frontend/src/main.tsx) | Browser entry point: React root, `StrictMode`, and global stylesheet import. |
| [`frontend/src/App.tsx`](../../../../frontend/src/App.tsx) | Current root UI. It is still the Vite starter; place the app shell here or mount the router here when routing is introduced. |
| [`frontend/src/index.css`](../../../../frontend/src/index.css) | Tailwind directives and global/theme styles. |
| [`frontend/src/App.css`](../../../../frontend/src/App.css) | Current Vite starter component styles; don't put new shared styles here by default. |
| [`frontend/src/components/ui/`](../../../../frontend/src/components/ui/) | Existing reusable Radix-based UI primitives. Reuse/extend these for shared controls rather than creating duplicate primitives. |
| [`frontend/src/lib/utils.ts`](../../../../frontend/src/lib/utils.ts) | Shared class-name helper `cn()`; see [tailwind-styling.md](tailwind-styling.md) for styling rules. |
| [`frontend/src/assets/`](../../../../frontend/src/assets/) | Imported frontend assets. Current contents are starter assets. |
| [`frontend/public/`](../../../../frontend/public/) | Static files served from the site root without imports. |
| [`frontend/package.json`](../../../../frontend/package.json) | Dependencies and `dev`, `build`, `lint`, and `preview` scripts. |
| [`frontend/vite.config.ts`](../../../../frontend/vite.config.ts) | Vite configuration and plugins. |
| [`frontend/tsconfig.app.json`](../../../../frontend/tsconfig.app.json) | TypeScript options for frontend source. |
| [`frontend/eslint.config.js`](../../../../frontend/eslint.config.js) | ESLint rules for TypeScript/React source. |
| [`frontend/tailwind.config.js`](../../../../frontend/tailwind.config.js) | Tailwind theme, content paths, and plugins. |
| [`frontend/index.html`](../../../../frontend/index.html) | Vite HTML document and mount element. |

The existing UI primitives are `alert-dialog`, `badge`, `button`, `card`, `dialog`, `dropdown-menu`, `input`, `label`, `scroll-area`, `select`, `separator`, `skeleton`, `sonner`, `switch`, `table`, `tabs`, and `tooltip`, all under `frontend/src/components/ui/`.

There are no feature modules, pages, layouts, router configuration, app services, or Zustand stores in `frontend/src` yet. Do not assume those paths exist or search them before a feature creates them.

## Target structure as the app grows

Create only directories needed by actual features; this is a guide, not a request to scaffold empty folders.

```text
frontend/src/
├── assets/                 # Imported images, fonts, and other assets
├── components/
│   └── ui/                 # Shared design-system primitives (existing)
├── features/
│   └── <feature>/
│       ├── components/     # Feature-only UI
│       ├── hooks/          # Feature-only hooks
│       ├── schemas/        # Feature validation schemas, when needed
│       ├── services/       # Feature API functions, when needed
│       ├── constants.ts    # Only when feature constants exist
│       └── types.ts        # Only when feature types need a separate file
├── hooks/                  # Hooks genuinely shared across features
├── layouts/                # Shared page shells, when needed
├── lib/                    # Shared low-level helpers (existing)
├── pages/                  # Route-level page components, when needed
├── routers/                # Central React Router configuration, when needed
├── services/               # Shared API client/integrations, only when shared
├── stores/
│   └── <feature>/          # Zustand stores by domain, only for shared client state
├── utils/                  # Shared domain-independent helpers, when needed
├── constants/              # App-wide constants, when needed
├── types/                  # Types shared across features, when needed
├── App.tsx                 # Root app composition
├── main.tsx                # Browser bootstrap
└── index.css               # Global styles and theme
```

Keep feature-specific code inside `features/<feature>/`; promote code to global folders only when multiple features genuinely share it. Avoid duplicating types, constants, services, or UI. Do not create `useLogic`, `useConnect`, or `useForm` for every component: extract hooks when logic is substantial, reusable, or easier to test independently.

## Import paths

- Use `./file` for imports from the same folder or a child folder.
- Use the configured `@/` alias for imports from sibling or parent folders.
- Do not use parent-relative paths such as `../file`.

## Routing and file placement

- When routing is needed, add the route tree in `frontend/src/routers/` (for example, `frontend/src/routers/index.tsx`) using `createBrowserRouter`. Mount one `RouterProvider` at the app root. Keep page components under `frontend/src/pages/` or within a feature when they are feature-owned.
- Put shared API setup in `frontend/src/services/` and feature-specific API functions in `frontend/src/features/<feature>/services/`. Keep network calls out of presentation components.
- Put shared Zustand stores in `frontend/src/stores/<feature>/`; see [zustand-store.md](zustand-store.md) for store design and middleware rules. Keep server/cache state in React Query rather than duplicating it in Zustand.
- Keep form UI in the feature component and validation/Formik logic in feature-local `schemas/` and `hooks/` when the form's complexity warrants those files. See [data-and-runtime.md](data-and-runtime.md).
