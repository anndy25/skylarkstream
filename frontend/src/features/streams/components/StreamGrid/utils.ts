export function getStreamGridLayout(
  streamCount: number,
  isFocused: boolean,
): string {
  return isFocused ? "single" : String(streamCount);
}

export function getStreamGridItemClassName(
  layout: string,
  index: number,
): string {
  if (layout === "2") return "md:my-auto md:aspect-video";
  if (layout === "3") {
    if (index < 2) return "md:col-span-2";
    if (index === 2) return "md:col-start-2 md:col-span-2";
  }
  if (layout === "5") {
    if (index < 3) return "lg:col-span-2";
    if (index === 3) return "lg:col-start-2 lg:col-span-2";
    if (index === 4) return "lg:col-start-4 lg:col-span-2";
  }
  return "";
}
