# Zustand store guidelines

Use Zustand for shared client state that multiple, non-local parts of the UI need. Keep component-local state in React and asynchronous server/cache state in TanStack React Query.

## Store organization

- Organize stores by feature/domain under `frontend/src/stores/<feature>/`; name the store file for its domain, such as `streamStore.ts`.
- Keep a store focused on one domain. Define related state and actions together; split types or slices only when the store grows enough to benefit from it.
- Put store-specific selectors/helpers next to the store. Do not create a store per component or a single application-wide store for unrelated features.
- Keep API transport and server cache data out of Zustand. Store only client state or a deliberate UI-facing projection that has a clear owner.
- Type state and actions explicitly. Use action names that describe intent, and expose actions rather than allowing components to implement update details.

## Immutable updates with Immer

Immer is a direct dependency. Use Zustand's `immer` middleware for stores with nested state or updates that benefit from draft syntax:

```ts
import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import { immer } from 'zustand/middleware/immer'

type StreamState = {
  streams: { id: string; name: string }[]
  selectedStreamId: string | null
  setSelectedStreamId: (id: string | null) => void
}

export const useStreamStore = create<StreamState>()(
  devtools(
    immer((set) => ({
      streams: [],
      selectedStreamId: null,
      setSelectedStreamId: (id) =>
        set((state) => {
          state.selectedStreamId = id
        }),
    })),
    { name: 'StreamStore' },
  ),
)
```

Immer draft mutation is safe only inside the middleware's `set` producer. Never mutate store state outside an update; do not both mutate a draft and return a replacement value from the same producer. For shallow updates, normal immutable Zustand `set` updates are also fine—do not add Immer mechanically to every store.

## Middleware

- Import middleware from Zustand's built-in entry points (`zustand/middleware` or `zustand/middleware/immer`); there is no separate middleware package to install.
- Use `devtools` for useful Redux DevTools inspection and give each store a stable, descriptive name. Keep middleware composition typed with `create<State>()(...)`.
- Use `persist` only for small, durable client preferences or settings that should survive reloads. Choose a stable storage key, persist only the necessary fields, and avoid persisting ephemeral playback/connection state or React Query data.
- Compose only middleware with a clear need. When combining DevTools with other middleware, keep `devtools` outermost (for example, `devtools(persist(immer(...)))`).
- Treat storage and hydration as asynchronous boundaries when applicable; render safely before persisted state has hydrated.

## Selectors and rerenders

- Select only the state a component needs. Use a direct selector for one primitive/value.
- Use `useShallow` from `zustand/react/shallow` when selecting multiple values into an object or array:

  ```tsx
  import { useShallow } from 'zustand/react/shallow'

  const { streams, selectedStreamId } = useStreamStore(
    useShallow((state) => ({
      streams: state.streams,
      selectedStreamId: state.selectedStreamId,
    })),
  )
  ```

- Prefer stable selectors and avoid subscribing to the whole store from a component.
