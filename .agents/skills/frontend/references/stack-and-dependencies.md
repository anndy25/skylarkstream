# Stack and dependency choices

Use the installed stack and `frontend/package.json` as the source of truth. Do not add a package when an installed library or a small native solution already meets the need.

## Installed project stack

- React 19, TypeScript 6, Vite 8
- React Router 8 for client-side routing
- TanStack React Query 5 for server/cache state
- Zustand 5 with its built-in middleware API for shared client state
- Immer 11 for immutable Zustand updates through the `immer` middleware
- `date-fns` for date parsing and formatting
- Formik and Yup for complex form state and validation
- Tailwind CSS 3 with Radix-based UI primitives under `src/components/ui`
- `lucide-react` for icons, `sonner` for toast notifications, and `hls.js` for HLS playback
- ESLint with TypeScript, React Hooks, and React Refresh rules

Use `date-fns` for date parsing and formatting rather than hand-written formatters or another date library. Be explicit about the expected timezone and locale when formatting dates.

Zustand middleware is imported from Zustand; it is not a separate package. See [zustand-store.md](zustand-store.md) for the recommended Immer and middleware composition. For Tailwind classes and theme colors, see [tailwind-styling.md](tailwind-styling.md). Prefer the existing UI primitives to introducing another component library.

## Dependencies not currently configured

- **Testing:** No test runner or React Testing Library is configured. For meaningful automated UI/business-logic tests, consider adding Vitest, a DOM environment, and Testing Library as a coherent setup; do not assume these are installed or add them for a trivial change.
- **Formatting:** Prettier is not configured. Follow existing formatting and ESLint; do not add another formatter unless the project explicitly adopts it.
- **HTTP client:** No separate client such as Axios is installed. Use the existing API integration and browser `fetch` where appropriate; add a client only for a concrete shared requirement, such as common interceptors or transport behavior.

These are recommendations, not a request to install packages. If a dependency is needed, explain the capability gap and keep the manifest and lockfile in sync.

## Commands

Run commands from `frontend/`:

- `npm run lint` — ESLint
- `npm run build` — TypeScript project build and Vite production build
- `npm run dev` — local development server

There is no test script at present.
