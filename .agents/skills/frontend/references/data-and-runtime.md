# Data, state, forms, and runtime

## Services and API data

- Keep API calls in service/data-access modules, not inside JSX or event handlers in presentation components.
- Reuse a common request helper if the project adds shared headers, authentication, cancellation, or error normalization. Avoid duplicating request behavior.
- Use TanStack React Query, already installed, for asynchronous server data and cache lifecycle when appropriate. Keep request/response types explicit and feature-scoped unless shared.
- Represent loading, empty, success, and error states in the UI. Do not hide failures or present a success-shaped fallback for failed requests.

## State ownership

- Use React state for state local to a component or a small subtree.
- Use Zustand only for shared client state; see [zustand-store.md](zustand-store.md) for store structure, immutable updates, middleware, and selectors.
- Use React Query for server state rather than copying cached responses into a global client store.
- Avoid prop drilling where a suitable existing context or store is clearer, but do not globalize state just to avoid a short prop chain.

## Forms and routing

- Keep simple forms simple. For forms with non-trivial fields, validation, or submission state, use the installed Formik and Yup packages:
  - Put the Yup validation schema in a feature-local `schemas/<formName>Schema.ts` file.
  - Put Formik setup (`initialValues`, `onSubmit`, and field/form state coordination) in a feature-local `hooks/use<FormName>Form.ts` when it is substantial or reusable.
  - Keep field markup and presentation in a feature-local `<FormName>Form.tsx` component. Submit through the feature service or callback; keep API calls out of the schema and UI.
  - For a small, one-off form, colocate the schema or Formik setup with its form component rather than creating empty scaffolding.
- Use React Router whenever client-side routing is required. Define routes in `frontend/src/routers/` using `createBrowserRouter`, and mount a single `RouterProvider` at the application root. Keep route definitions out of page components.
- Apply route-level lazy loading/code splitting for substantial pages or feature bundles using React Router's lazy route support. Use `React.lazy` and `Suspense` for suitable non-route UI. Provide an appropriate loading fallback and avoid splitting tiny components without a benefit.
- Add protected routes only where the product requires authorization; do not scaffold unused guards.

## Stream playback

- Browsers do not natively play RTSP URLs in an HTML `<video>` element. Use the browser-playable stream contract provided by the backend; do not treat an `rtsp://` URL as directly playable.
- `hls.js` is already installed for HLS playback. Integrate it through a focused player component or hook, and handle attach, load, playback errors, and cleanup when the source or component lifecycle changes.
- Keep transport/protocol details aligned with backend requirements and the project architecture. Do not invent a conversion endpoint or promise a protocol the backend does not provide.
