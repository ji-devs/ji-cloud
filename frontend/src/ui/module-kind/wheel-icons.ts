// The pictures of the Alef-Bet Wheel, with a star in the middle, and of the Shoresh Wheel, with a plant and its roots: small
// wheels, which have turned in the "hover" ones.
//
// Consumers: moduleIconFallback. They are here because they are drawn with code; one of the same name on the media host
// would be shown instead.
const COLORS = ["#fd9087", "#ffd35c", "#73d08f", "#6ea3ff", "#b79bff", "#fd9087", "#ffd35c", "#73d08f", "#6ea3ff", "#b79bff"];
/** All the small icons of the sidebar have this color. */
const SMALL = "#d0e1fe";

const LARGE_SIZE = 'width="150" height="128" viewBox="-75 -64 150 128"';
const SMALL_SIZE = 'width="80" height="80" viewBox="-60 -60 120 120"';
const PART = 360 / COLORS.length;

const point = (radius: number, degrees: number): string => {
  const angle = (degrees * Math.PI) / 180;
  return `${(radius * Math.sin(angle)).toFixed(1)} ${(-radius * Math.cos(angle)).toFixed(1)}`;
};

const triangle = (turn: number, color: string): string =>
  `<path fill="none" stroke="${color}" stroke-width="5" stroke-linejoin="round" d="M${[0, 120, 240].map((angle) => point(27, angle + turn)).join("L")}Z"/>`;

const star = (color: string): string => triangle(0, color) + triangle(180, color);

/** The word for a root of three letters is that of a plant's root. */
const plant = (leaves: string, roots: string): string =>
  `<path fill="none" stroke="${leaves}" stroke-width="5" stroke-linecap="round" d="M0 2V-14"/><path fill="${leaves}" d="M0-12C-2-24-12-27-20-25C-19-15-11-10 0-12ZM0-12C2-24 12-27 20-25C19-15 11-10 0-12Z"/><path fill="none" stroke="${roots}" stroke-width="5" stroke-linecap="round" d="M0 2V24M0 4C-2 14-10 13-16 20M0 4C2 14 10 13 16 20"/>`;

/** `turn` in degrees. */
function wheel(size: string, colors: readonly string[], middle: string, turn: number): string {
  const part = (color: string, index: number): string =>
    `<path fill="${color}" stroke="#fff" stroke-width="2.5" d="M${point(54, index * PART)}A54 54 0 0 1 ${point(54, (index + 1) * PART)}L${point(35, (index + 1) * PART)}A35 35 0 0 0 ${point(35, index * PART)}Z"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" ${size}><g transform="rotate(${turn})">${colors.map(part).join("")}</g>${middle}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** By the path on the media host. */
function iconsOf(large: string, small: string): (path: string) => string {
  const [still, turned] = [wheel(LARGE_SIZE, COLORS, large, 0), wheel(LARGE_SIZE, COLORS, large, -PART)];
  const smallWheel = wheel(SMALL_SIZE, COLORS.map(() => SMALL), small, 0);
  return (path) => (path.includes("/small/") ? smallWheel : path.includes("-hover") ? turned : still);
}

export const alefBetWheelIcon = iconsOf(star("#5662a3"), star(SMALL));
export const shoreshWheelIcon = iconsOf(plant("#3ba55d", "#c2185b"), plant(SMALL, SMALL));
