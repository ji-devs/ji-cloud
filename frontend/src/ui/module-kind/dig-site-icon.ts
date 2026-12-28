// The pictures of a Dig Site: a jar in the ground and the shovel that dug it up. The jar has come out in the "hover" one.
//
// Consumers: moduleIconFallback. They are here because they are drawn with code; one of the same name on the media host
// would be shown instead.
interface Colors {
  readonly jar: string;
  readonly band: string;
  readonly handle: string;
  readonly blade: string;
  readonly soil: string;
  readonly deepSoil: string;
}

const COLORS: Colors = { jar: "#fd9087", band: "#ffd35c", handle: "#6ea3ff", blade: "#8b9bb4", soil: "#c99a6b", deepSoil: "#a97a4e" };
/** All the small icons of the sidebar have this color. */
const SMALL = "#d0e1fe";
const SMALL_COLORS: Colors = { jar: SMALL, band: "#fff", handle: SMALL, blade: SMALL, soil: SMALL, deepSoil: SMALL };

function picture(size: string, colors: Colors, lift: number): string {
  const jar =
    `<g transform="translate(0 ${-lift})"><path fill="none" stroke="${colors.jar}" stroke-width="6" d="M44 42C26 40 26 62 38 64M76 42C94 40 94 62 82 64"/>` +
    `<path fill="${colors.jar}" d="M46 28a4 4 0 0 1 4-4h20a4 4 0 0 1 4 4v3a4 4 0 0 1-3 4c0 8 17 14 17 34 0 19-12 31-28 31S32 88 32 69c0-20 17-26 17-34a4 4 0 0 1-3-4z"/>` +
    `<path fill="none" stroke="${colors.band}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" d="M38 64l7-6 7 6 8-6 8 6 7-6 7 6"/></g>`;
  const shovel =
    `<g transform="rotate(16 112 90)"><path fill="none" stroke="${colors.handle}" stroke-width="7" stroke-linecap="round" d="M112 20V66M101 20h22"/>` +
    `<path fill="${colors.blade}" d="M97 62h30v20c0 11-8 18-15 23-7-5-15-12-15-23z"/></g>`;
  const ground =
    `<path fill="${colors.soil}" d="M6 90c12-7 24-3 36-3s22-5 36-3 24 5 36 2 20-1 30 3v23a10 10 0 0 1-10 10H16a10 10 0 0 1-10-10z"/>` +
    `<path fill="${colors.deepSoil}" d="M6 106c20-6 40 4 64 0s48-6 74 0v6a10 10 0 0 1-10 10H16a10 10 0 0 1-10-10z"/>`;
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" ${size}>${jar}${shovel}${ground}</svg>`)}`;
}

const LARGE_SIZE = 'width="150" height="128" viewBox="0 0 150 128"';
const IN_THE_GROUND = 0;
const DUG_UP = 18;

const still = picture(LARGE_SIZE, COLORS, IN_THE_GROUND);
const dugUp = picture(LARGE_SIZE, COLORS, DUG_UP);
const small = picture('width="80" height="80" viewBox="-5 -10 160 150"', SMALL_COLORS, IN_THE_GROUND);

/** The picture for a path on the media host. */
export function digSiteIcon(path: string): string {
  if (path.includes("/small/")) return small;
  return path.includes("-hover") ? dugUp : still;
}
