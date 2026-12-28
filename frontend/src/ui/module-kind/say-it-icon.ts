// The pictures of a Say It: a microphone that hears somebody, and a check mark. In the "hover" one the sound is louder.
//
// Consumers: moduleIconFallback. They are here because they are drawn with code; one of the same name on the media host
// would be shown instead.
interface Colors {
  readonly bubble: string;
  readonly words: string;
  readonly microphone: string;
  readonly grille: string;
  readonly stand: string;
  readonly sound: string;
}

const COLORS: Colors = { bubble: "#6ea3ff", words: "#fff", microphone: "#fd6b71", grille: "#ffb0b3", stand: "#8b9bb4", sound: "#ffd35c" };
/** All the small icons of the sidebar have this color. */
const SMALL = "#d0e1fe";
const SMALL_COLORS: Colors = { bubble: SMALL, words: "#fff", microphone: SMALL, grille: "#fff", stand: SMALL, sound: SMALL };

/** The sound that comes from the microphone, one line further out each. */
const WAVES = ["M88 44c5 6 5 18 0 24", "M98 36c9 11 9 29 0 40", "M108 28c13 16 13 40 0 56"];

function picture(size: string, colors: Colors, waves: number): string {
  const microphone =
    `<path fill="none" stroke="${colors.stand}" stroke-width="6" stroke-linecap="round" d="M34 58c0 34 44 34 44 0M56 84v22M40 108h32"/>` +
    `<rect x="42" y="22" width="28" height="50" rx="14" fill="${colors.microphone}"/>` +
    `<path fill="none" stroke="${colors.grille}" stroke-width="4" stroke-linecap="round" d="M50 38h12M50 48h12M50 58h12"/>`;
  const sound = `<path fill="none" stroke="${colors.sound}" stroke-width="6" stroke-linecap="round" d="${WAVES.slice(0, waves).join("")}"/>`;
  const check = `<path fill="${colors.bubble}" d="M112 88h26a8 8 0 0 1 8 8v14a8 8 0 0 1-8 8h-20l-10 8v-8a8 8 0 0 1-4-8V96a8 8 0 0 1 8-8z"/><path fill="none" stroke="${colors.words}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" d="M116 103l6 6 11-12"/>`;
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" ${size}>${microphone}${sound}${check}</svg>`)}`;
}

const LARGE_SIZE = 'width="150" height="128" viewBox="0 0 150 128"';
const [QUIET, LOUD] = [2, 3];

const still = picture(LARGE_SIZE, COLORS, QUIET);
const louder = picture(LARGE_SIZE, COLORS, LOUD);
const small = picture('width="80" height="80" viewBox="0 -4 150 140"', SMALL_COLORS, QUIET);

/** The picture for a path on the media host. */
export function sayItIcon(path: string): string {
  if (path.includes("/small/")) return small;
  return path.includes("-hover") ? louder : still;
}
