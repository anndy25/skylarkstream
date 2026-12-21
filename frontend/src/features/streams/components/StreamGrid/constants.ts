export const STREAM_GRID_LAYOUT_CLASSES: Record<string, string> = {
  single:
    "h-full min-h-0 w-full grid-cols-1",
  "1": "mx-auto w-full max-w-[1320px] grid-cols-1",
  "2": "mx-auto my-auto w-full max-w-[1320px] grid-cols-1 md:grid-cols-2",
  "3": "grid-cols-1 md:grid-cols-4 md:grid-rows-[repeat(2,minmax(210px,1fr))]",
  "4": "grid-cols-1 md:grid-cols-2 md:grid-rows-[repeat(2,minmax(210px,1fr))]",
};
