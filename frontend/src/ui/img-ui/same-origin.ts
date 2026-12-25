// Whether an image URL is on the page's origin (ts-utils/image.ts): cross-origin images load with
// crossorigin="anonymous" so that canvases may read them. Consumers: ImgUi, ImgJi and the other image components.
export function sameOrigin(url: string): boolean {
  if (!url.startsWith("http://") && !url.startsWith("https://")) return true;
  return new URL(url).origin === window.location.origin;
}
