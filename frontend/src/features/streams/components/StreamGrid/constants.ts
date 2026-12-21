export const STREAM_GRID_LAYOUT_CLASSES: Record<string, string> = {
  single:
    "mx-auto min-h-[min(68vh,620px)] w-full max-w-[1320px] grid-cols-1 sm:min-h-[min(70vh,760px)]",
  "1": "mx-auto w-full max-w-[1320px] grid-cols-1",
  "2": "mx-auto my-auto w-full max-w-[1320px] grid-cols-1 md:grid-cols-2",
  "3": "grid-cols-1 md:grid-cols-4 md:grid-rows-[repeat(2,minmax(210px,1fr))]",
  "4": "grid-cols-1 md:grid-cols-2 md:grid-rows-[repeat(2,minmax(210px,1fr))]",
  "5": "grid-cols-1 md:grid-cols-2 lg:grid-cols-6 lg:grid-rows-[repeat(2,minmax(210px,1fr))]",
  "6": "grid-cols-1 md:grid-cols-2 lg:grid-cols-3 lg:grid-rows-[repeat(2,minmax(210px,1fr))]",
};
