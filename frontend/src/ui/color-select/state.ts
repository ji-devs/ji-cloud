// The colour picker's state: the chosen colour, the theme's and the user's colours, and the requests on the latter.
//
// Owns: components/src/color_select/{state,actions}.rs.
// Consumers: ./color-select.tsx; groups/cards/edit/sidebar/step-2/custom-background creates one.
// Cases: color-select.test.tsx.
import type { ThemeId } from "../../contract/index";
import { api } from "../../lib/api";
import { createAsyncLoader } from "../../lib/async-loader";
import { hexToRgba8 } from "../../lib/colors";
import { index } from "../../lib/crash";
import { createMutable, type Mutable } from "../../lib/mutable";
import type { Rgba8 } from "../../lib/themes";

const SYSTEM_COLORS: readonly string[] = [
  "#00000000",
  "#ffffffff",
  "#fffcc7ff",
  "#fff445ff",
  "#feae2aff",
  "#f34826ff",
  "#ff0303ff",
  "#fdcdf1ff",
  "#f74ac8ff",
  "#da0f63ff",
  "#9517acff",
  "#7a28fbff",
  "#b0c7faff",
  "#2d9bf0ff",
  "#414cb3ff",
  "#09168dff",
  "#22bed9ff",
  "#1aa09dff",
  "#077472ff",
  "#8fd150ff",
  "#cfe741ff",
  "#cececeff",
  "#808080ff",
  "#1a1a1aff",
];

export interface ColorSelector {
  readonly value: Mutable<Rgba8 | null>;
  /** Reactive. */
  readonly themeId: () => ThemeId;
  readonly systemColors: readonly Rgba8[];
  readonly userColors: Mutable<readonly Rgba8[]>;
  readonly onSelect: ((color: Rgba8 | null) => void) | undefined;
  readonly label: string | undefined;
}

/** ColorSelector::new. `themeId` is read reactively. */
export function createColorSelector(
  themeId: () => ThemeId,
  initValue: Rgba8 | null,
  label: string | undefined,
  onSelect: ((color: Rgba8 | null) => void) | undefined,
): ColorSelector {
  return {
    value: createMutable(initValue),
    themeId,
    systemColors: SYSTEM_COLORS.map(hexToRgba8),
    userColors: createMutable<readonly Rgba8[]>([]),
    onSelect,
    label,
  };
}

export function isSameColor(a: Rgba8, b: Rgba8 | null): boolean {
  return b !== null && a.r === b.r && a.g === b.g && a.b === b.b && a.a === b.a;
}

export function setSelected(state: ColorSelector, value: Rgba8 | null): void {
  state.onSelect?.(value);
  state.value.set(value);
}

/** Starts loading the user's colours; the returned function drops the request. A failed one leaves none. */
export function loadUserColors(state: ColorSelector): () => void {
  const loader = createAsyncLoader();
  loader.load(async (run, client) => {
    const resp = await run(client.withAuth("user.colors.Get", {}));
    if (resp.ok) state.userColors.set(resp.value.colors);
  });
  return () => loader.cancel();
}

/** The new colour is also selected. A failure does nothing. */
export async function addUserColor(state: ColorSelector, color: Rgba8): Promise<void> {
  const resp = await api.withAuth("user.colors.Create", {}, { color });
  if (!resp.ok) return;
  state.userColors.update((colors) => [...colors, color]);
  setSelected(state, color);
}

/** The API deletes by position. A failure does nothing. */
export async function deleteUserColor(state: ColorSelector, at: number): Promise<void> {
  const resp = await api.withAuth("user.colors.Delete", { i_32: at });
  if (!resp.ok) return;
  index(state.userColors.get(), at);
  state.userColors.update((colors) => colors.filter((_, i) => i !== at));
}
