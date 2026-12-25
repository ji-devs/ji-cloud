// Themes and fonts: the lookups on ThemeId (utils/src/themes.rs ThemeIdExt), the CSS custom properties every theme
// has on <html> (elements/src/_themes/themes.ts setRootVars), and the font loading of the module pages.
//
// Owns: one reading of frontend/config/themes.json and fonts.json (they stay in frontend/config, which the Rust and Lit
// sources also read),
// the ThemeId <-> theme-id string table (strum kebab-case of shared/rust ThemeId, body.rs:705-789), and the pure
// logic of frontend/apps/crates/utils/src/themes.rs, utils/src/fonts.rs, frontend/elements/src/_themes/themes.ts and
// core/wysiwyg/wysiwyg-theme.ts. Applying the variables to the document is ui/styles/theme-vars.ts.
// External contract: the property names --theme-<id>-<part> (theme-root-vars.json, captured from the legacy stack) are
// read by module CSS (cards, text); the theme-id strings are media paths (ui/theme/<id>/...).
// Consumers: module shells (root variables, fonts), the text editor (font menu, wysiwyg variables), the colour
// select (theme colours), the theme selector (order, premium, label), cards print (font list).
// Cases: unit tests (themes.test.ts) against the real config files and the goldens captured from the legacy stack;
// the module and text cases exercise it in the browser.
import {
  parseThemeColor,
  tryDecodeFontConfigs,
  tryDecodeThemeConfigs,
  type FontConfigs,
  type ThemeConfig,
  type ThemeConfigs,
  type ThemeId,
} from "../contract/index";
import THEMES_JSON from "../../config/themes.json";
import FONTS_JSON from "../../config/fonts.json";
import { expectOkJi, panic, unwrapJi } from "./crash";
import { mediaUrl, REMOTE_TARGET } from "./env";

/** Every ThemeId in declaration order: ThemeId::iter() (theme_selector/dom.rs:30 lists the themes in this order). */
export const THEME_IDS: readonly ThemeId[] = [
  "Blank", "Jigzi", "JigziGreen", "JigziBlue", "JigziRed", "Chalkboard", "Iml", "HebrewReading", "MyNotebook",
  "BackToSchool", "BackToSchoolYouth", "MyWorkspace", "Comix", "Surreal", "Abstract", "Denim", "HappyBrush",
  "Graffiti", "JewishText", "NumberGames", "WonderLab", "ShabbatShalom", "RoshHashana", "RoshHashanah",
  "AppleWithHoney", "Pomegranate", "YomKippur", "HappySukkot", "Sukkot", "TuBishvat", "IlluminatingHanukkah",
  "Chanukah", "ChanukahLights", "Purim", "PurimFeast", "PurimSweets", "HappyPassover", "PassoveMatza",
  "PassoverSeder", "LagBaOmer", "HappyShavuot", "ShavuotDishes", "ShavuotFields", "OurIsrael", "Israel",
  "JerusalemCity", "JerusalemWall", "NoahsArk", "GardenOfEden", "JewishStories", "LovelySpring", "Spring", "Flowers",
  "Nature", "SillyMonsters", "DinoGames", "WatermelonSummer", "SummerPool", "ExcitingFall", "Autumn", "WinterSnow",
  "IceAge", "LostInSpace", "Space", "Camping", "HappyBirthday", "Valentine", "Jungle", "OurPlanet", "Theater", "Sport",
  "Travel",
];

// Legacy behavior: shared/rust/src/domain/module/body.rs:718-765 (PB-Q-base-17): the wire name is the variant name
// (including the misspelt PassoveMatza) while the id string is strum kebab-case with three irregular overrides.
/** ThemeIdExt::as_str_id (utils/src/themes.rs:53-55): the key in themes.json, CSS names and media paths. */
export const THEME_ID_STR: Readonly<Record<ThemeId, string>> = {
  Blank: "blank", Jigzi: "jigzi", JigziGreen: "jigzi-green", JigziBlue: "jigzi-blue", JigziRed: "jigzi-red",
  Chalkboard: "chalkboard", Iml: "iml", HebrewReading: "hebrew-reading", MyNotebook: "my-notebook",
  BackToSchool: "back-to-school", BackToSchoolYouth: "back-to-school-youth", MyWorkspace: "my-workspace",
  Comix: "comix", Surreal: "surreal", Abstract: "abstract", Denim: "denim", HappyBrush: "happy-brush",
  Graffiti: "graffiti", JewishText: "jewish-text", NumberGames: "number-games", WonderLab: "wonder-lab",
  ShabbatShalom: "shabbat-shalom", RoshHashana: "rosh-hashana", RoshHashanah: "rosh-hashanah",
  AppleWithHoney: "apple-with-honey", Pomegranate: "pomegranate", YomKippur: "yom-kippur",
  HappySukkot: "happy-sukkot", Sukkot: "sukkot", TuBishvat: "tubishvat",
  IlluminatingHanukkah: "illuminating-hanukkah", Chanukah: "chanukah", ChanukahLights: "chanukah-lights",
  Purim: "purim", PurimFeast: "purim-feast", PurimSweets: "purim-sweets", HappyPassover: "happy-passover",
  PassoveMatza: "passover-matza", PassoverSeder: "passover-seder", LagBaOmer: "lag-ba-omer",
  HappyShavuot: "happy-shavuot", ShavuotDishes: "shavuot-dishes", ShavuotFields: "shavuot-fields",
  OurIsrael: "our-israel", Israel: "israel", JerusalemCity: "jerusalem-city", JerusalemWall: "jerusalem-wall",
  NoahsArk: "noahs-ark", GardenOfEden: "garden-of-eden", JewishStories: "jewish-stories",
  LovelySpring: "lovely-spring", Spring: "spring", Flowers: "flowers", Nature: "nature",
  SillyMonsters: "silly-monsters", DinoGames: "dino-games", WatermelonSummer: "watermelon-summer",
  SummerPool: "summer-pool", ExcitingFall: "exciting-fall", Autumn: "autumn", WinterSnow: "winter-snow",
  IceAge: "ice-age", LostInSpace: "lost-in-space", Space: "space", Camping: "camping",
  HappyBirthday: "happy-birthday", Valentine: "valentine_s-day", Jungle: "jungle", OurPlanet: "our-planet",
  Theater: "theater", Sport: "sport", Travel: "travel",
};

export { DEFAULT_THEME_ID } from "./module-body/body";

export function themeIdStr(id: ThemeId): string {
  return THEME_ID_STR[id];
}

let themes: ThemeConfigs | undefined;
let fonts: FontConfigs | undefined;

/** The themes, read on first use, like the Rust Lazy (themes.rs:12-17: expect_ji("Invalid Themes")). */
export function themeConfigs(): ThemeConfigs {
  themes ??= expectOkJi(tryDecodeThemeConfigs(THEMES_JSON), "Invalid Themes");
  return themes;
}

/** The fonts, read on first use (fonts.rs:10-15: expect_ji("Invalid Fonts")). */
export function fontConfigs(): FontConfigs {
  fonts ??= expectOkJi(tryDecodeFontConfigs(FONTS_JSON), "Invalid Fonts");
  return fonts;
}

/** ThemeIdExt::map_theme (themes.rs:58-65): a theme missing from themes.json is an unwrap_ji crash. */
export function themeConfig(id: ThemeId): ThemeConfig {
  return unwrapJi(themeConfigs()[themeIdStr(id)]);
}

/** RGBA8 as rgb::RGBA8 holds it; alpha is always 255 for theme colours. */
export type Rgba8 = { r: number; g: number; b: number; a: number };

/** ThemeIdExt::get_colors (themes.rs:45-47): the colour select's theme swatches. */
export function themeColors(id: ThemeId): Rgba8[] {
  return themeConfig(id).colors.map(parseThemeColor);
}

/** ThemeIdExt::get_text_editor_fonts (themes.rs:49-51). */
export function themeTextEditorFonts(id: ThemeId): readonly string[] {
  return themeConfig(id).textEditor.fontList;
}

/** `theme.premium` as the theme selector reads it (theme_selector/dom.rs:35,38); absent is false. */
export function themePremium(id: ThemeId): boolean {
  return themeConfig(id).premium ?? false;
}

/** The label the theme selector option shows (elements module/_common/edit/widgets/theme-selector/option.ts:171). */
export function themeLabel(id: ThemeId): string {
  return themeConfig(id).label.en;
}

/** font_families_iter (fonts.rs:6-8): every font-family name of fonts.json (file order; Rust's HashMap had none). */
export function fontFamilyNames(): string[] {
  return Object.keys(fontConfigs());
}

/**
 * The text editor's font menu (components/src/text_editor/state.rs:94-110): the theme's fontList, then every
 * fonts.json name, sorted by the lowercased name. The sort is stable and no two entries share a lowercased name
 * today, so the HashMap order the Rust side started from does not show.
 */
export function textEditorFontMenu(id: ThemeId): string[] {
  const list = [...themeTextEditorFonts(id), ...fontFamilyNames()];
  const key = (font: string): string => font.toLowerCase();
  return list.sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
}

/**
 * The CSS font-family list cards print uses (module/_common/edit/jig/post_preview/print/cards.rs:24-27):
 * `font_families[cards.font_family]`, a Rust index that panics when out of range.
 */
export function cardsPrintFontFamily(id: ThemeId, configs: ThemeConfigs = themeConfigs()): string {
  const theme = unwrapJi(configs[themeIdStr(id)]);
  const index = theme.cards.fontFamily;
  const family = theme.fontFamilies[index];
  if (family === undefined) {
    return panic(`index out of bounds: the len is ${theme.fontFamilies.length} but the index is ${index}`);
  }
  return family;
}

/**
 * The font names the print-card elements load from their `fonts` attribute (elements module/_groups/cards/edit/
 * print/single.ts:71-76, double.ts:84-89): split on ",", trimmed, every "'" removed.
 */
export function printFontNames(fontFamily: string): string[] {
  return fontFamily
    .split(",")
    .map((font) => font.trim())
    .map((font) => font.replaceAll("'", ""));
}

/** Media path of a theme selector option icon (theme-selector/option.ts:6-8); optionType is "cards" or absent. */
export function themeOptionIconPath(id: ThemeId, hover: boolean, optionType?: string): string {
  return `theme/${themeIdStr(id)}/icon${optionType ? `-${optionType}` : ""}${hover ? "-hover" : ""}.jpg`;
}

// ---------- colour arithmetic of frontend/ts-utils/hex.ts, kept exactly (the CSS values depend on its rounding) ----------

/** hexStringToNumber (ts-utils/hex.ts:1-34): a leading "0x" dropped, every non-hex character skipped. */
export function hexStringToNumber(text: string): number {
  const s = text.startsWith("0x") ? text.slice(2) : text;
  let acc = "";
  for (const c of s.toLowerCase()) if (/[0-9a-f]/.test(c)) acc += c;
  return Number.parseInt(acc, 16);
}

/** hexNumberToRgb (ts-utils/hex.ts:36-38). */
export function hexNumberToRgb(n: number): [number, number, number] {
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
}

/** rgbToHsl (ts-utils/hex.ts:48-91): hue, saturation and lightness rounded to one decimal by toFixed(1). */
export function rgbToHsl(red: number, green: number, blue: number): [number, number, number] {
  const r = red / 255;
  const g = green / 255;
  const b = blue / 255;
  const cmin = Math.min(r, g, b);
  const cmax = Math.max(r, g, b);
  const delta = cmax - cmin;
  let h: number;
  if (delta === 0) h = 0;
  else if (cmax === r) h = ((g - b) / delta) % 6;
  else if (cmax === g) h = (b - r) / delta + 2;
  else h = (r - g) / delta + 4;
  h = +(h * 60).toFixed(1);
  if (h < 0) h += 360;
  const l = (cmax + cmin) / 2;
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));
  return [h, +(s * 100).toFixed(1), +(l * 100).toFixed(1)];
}

// ---------- CSS custom properties ----------

// setRootVars walks textEditor's own key order filtered to these four (elements/src/_themes/themes.ts:103-108); every
// theme writes them in this order (themes.test.ts checks), so a fixed order gives the same properties in the same order.
const TEXT_EDITOR_KEYS = ["h1", "h2", "p1", "p2"] as const;

/** The amount setRootVars lightens the card border by for -light-hsl (elements _themes/themes.ts:149). */
const CARDS_BORDER_LIGHTEN = 25;

/**
 * The custom properties setRootVars wrote on <html> (elements/src/_themes/themes.ts:70-173), in its order: every
 * theme in themes.json order, then h1, h2, p1, p2 (family, size, color, color-var), then the cards properties.
 * A colour index out of range threw a TypeError there (no theme has one).
 */
export function themeRootVars(configs: ThemeConfigs = themeConfigs()): [string, string][] {
  const out: [string, string][] = [];
  for (const [id, theme] of Object.entries(configs)) {
    const hexAt = (mapping: number): string => {
      const hex = theme.colors[mapping];
      if (hex === undefined) throw new TypeError(`theme ${id}: no colour ${mapping}`);
      return hex;
    };
    const rgb = (mapping: number, kind: "color" | "var"): string => {
      const [r, g, b] = hexNumberToRgb(hexStringToNumber(hexAt(mapping)));
      return kind === "var" ? `${r}, ${g}, ${b}` : `rgba(${r}, ${g}, ${b}, 1.0)`;
    };
    const lighten = (mapping: number, amount: number): string => {
      const [h, s, l] = rgbToHsl(...hexNumberToRgb(hexStringToNumber(hexAt(mapping))));
      return `${h}, ${s}%, ${l + amount > 100 ? 100 : l + amount}%`;
    };
    // Legacy behavior: frontend/elements/src/_themes/themes.ts:97-99 (PB-Q-text-20): an index past fontFamilies
    // (purim-sweets p1) writes the string "undefined".
    const fontFamily = (mapping: number): string => String(theme.fontFamilies[mapping]);
    for (const key of TEXT_EDITOR_KEYS) {
      const value = theme.textEditor[key];
      out.push([`--theme-${id}-${key}-font-family`, fontFamily(value.fontFamily)]);
      out.push([`--theme-${id}-${key}-font-size`, `${value.fontSize}rem`]);
      out.push([`--theme-${id}-${key}-color`, rgb(value.fontColor, "color")]);
      out.push([`--theme-${id}-${key}-color-var`, rgb(value.fontColor, "var")]);
    }
    const cards = theme.cards;
    out.push([`--theme-${id}-cards-color`, rgb(cards.fontColor, "color")]);
    out.push([`--theme-${id}-cards-color-var`, rgb(cards.fontColor, "var")]);
    out.push([`--theme-${id}-cards-border-color`, rgb(cards.borderColor, "color")]);
    out.push([`--theme-${id}-cards-border-color-var`, rgb(cards.borderColor, "var")]);
    out.push([`--theme-${id}-cards-border-color-light-hsl`, lighten(cards.borderColor, CARDS_BORDER_LIGHTEN)]);
    out.push([`--theme-${id}-cards-fill-color`, rgb(cards.fillColor, "color")]);
    out.push([`--theme-${id}-cards-fill-color-var`, rgb(cards.fillColor, "var")]);
    out.push([`--theme-${id}-cards-font-family`, fontFamily(cards.fontFamily)]);
    out.push([`--theme-${id}-cards-font-family-lettering-left`, fontFamily(cards.fontFamilyLetteringLeft)]);
    out.push([`--theme-${id}-cards-font-family-lettering-right`, fontFamily(cards.fontFamilyLetteringRight)]);
  }
  return out;
}

/**
 * The properties the text editor sets on itself for a theme (elements core/wysiwyg/wysiwyg-theme.ts:9-31):
 * --<el>-color (the "#RRGGBB" as written), --<el>-font, --<el>-font-size for h1, h2, p1, p2.
 */
export function wysiwygThemeVars(id: ThemeId): [string, string][] {
  const theme = themeConfig(id);
  const out: [string, string][] = [];
  for (const key of TEXT_EDITOR_KEYS) {
    const variant = theme.textEditor[key];
    // Legacy behavior: frontend/elements/src/core/wysiwyg/wysiwyg-theme.ts:23 (PB-Q-text-20): purim-sweets p1 has no
    // font at its index, so the property is the string "undefined".
    out.push([`--${key}-color`, String(theme.colors[variant.fontColor])]);
    out.push([`--${key}-font`, String(theme.fontFamilies[variant.fontFamily])]);
    out.push([`--${key}-font-size`, `${variant.fontSize}rem`]);
  }
  return out;
}

// ---------- fonts ----------

/**
 * The URL of a font file: mediaUi(`fonts/${file}`) (elements _themes/themes.ts:192; ts-utils/path.ts:11). That host
 * follows NODE_ENV (ts-utils/config.ts:22-30: development -> LOCAL_MEDIA_URL, else URL_MEDIA); local builds are the
 * development ones, so the build target gives the same host.
 */
export function fontFileUrl(file: string, mediaOrigin: string = mediaUrl(REMOTE_TARGET)): string {
  return `${mediaOrigin}/ui/fonts/${file}`;
}

/** What `new FontFace(...)` received for one font (elements _themes/themes.ts:185-198). */
export type FontFaceSpec = { family: string; source: string; descriptors: { unicodeRange?: string } };

/** The FontFace arguments for a fonts.json entry; an empty range is left out like an absent one. */
export function fontFaceSpec(family: string, font: { file: string; format: string; range?: string }, mediaOrigin?: string): FontFaceSpec {
  const descriptors: { unicodeRange?: string } = {};
  if (font.range !== undefined && font.range !== "") descriptors.unicodeRange = font.range;
  return { family, source: `url(${fontFileUrl(font.file, mediaOrigin)}) format('${font.format}')`, descriptors };
}

/** The fonts that a content (JSON) names, in its texts, and those of its theme. CSS ignores the case of a font's name. */
export function fontsUsed(content: string, theme: ThemeId): string[] {
  // Whole names only: "Rubik" is also the start of "RubikDirt".
  const texts = [content, ...themeConfig(theme).fontFamilies].flatMap((text) => text.split(/["'\\,]/));
  const named = new Set(texts.map((text) => text.trim().toLowerCase()));
  return fontFamilyNames().filter((name) => named.has(name.toLowerCase()));
}

/** The parts of the document's FontFaceSet and FontFace the loader uses (tests pass fakes). */
export type FontHost<Face> = {
  createFace(spec: FontFaceSpec): Face;
  load(face: Face): void;
  add(face: Face): void;
  ready(): Promise<unknown>;
};

export type FontLoader = {
  /**
   * loadFonts: creates a face for each name not queued by an earlier call and resolves when document.fonts is ready.
   * A name repeated within one call gets a face per occurrence: the filter runs before the queueing
   * (elements/src/_themes/themes.ts:180-183).
   */
  loadFonts(names: readonly string[]): Promise<void>;
  /** loadFonts, and adds the other fonts without loading them: the browser gets one when a text uses it after all. */
  loadFontsFirst(names: readonly string[]): Promise<void>;
  /** loadAllFonts: every fonts.json font. */
  loadAllFonts(): Promise<void>;
};

/** loadFonts and loadAllFonts (elements _themes/themes.ts:175-211) over a font host; one per document. */
export function createFontLoader<Face>(host: FontHost<Face>, configs: () => FontConfigs = fontConfigs): FontLoader {
  const queued = new Set<string>();
  const loadFonts = (names: readonly string[]): Promise<void> => {
    // Filter first, then queue and create each face in turn (elements/src/_themes/themes.ts:180-204).
    for (const name of names.filter((n) => !queued.has(n))) {
      queued.add(name);
      const font = configs()[name];
      // Legacy behavior: frontend/elements/src/_themes/themes.ts:185 (PB-T050C1-001): a name fonts.json does not
      // have (the print cards pass 'Alef-Regular', 'OpenSans-Regular') throws a TypeError after it is queued, so
      // the names after it in the same call are never loaded.
      if (font === undefined) throw new TypeError(`Cannot destructure property 'file' of 'FONTS[name]' as it is undefined.`);
      const face = host.createFace(fontFaceSpec(name, font));
      // load() starts the download now instead of on first use; its promise is not awaited (themes.ts:200-201).
      host.load(face);
      host.add(face);
    }
    return host.ready().then(() => {
      // Logged on every call (elements/src/_themes/themes.ts:206).
      console.log("fonts are ready!");
    });
  };
  const loadFontsFirst = (names: readonly string[]): Promise<void> => {
    const loading = loadFonts(names);
    for (const [name, font] of Object.entries(configs())) {
      if (queued.has(name)) continue;
      queued.add(name);
      host.add(host.createFace(fontFaceSpec(name, font)));
    }
    return loading;
  };
  return { loadFonts, loadFontsFirst, loadAllFonts: () => loadFonts(Object.keys(configs())) };
}

let documentLoader: FontLoader | undefined;

/** The loader of this document: one queue per document, like the module-level `fontsQueued` (elements _themes/themes.ts:175). */
export function documentFonts(): FontLoader {
  documentLoader ??= createFontLoader<FontFace>({
    createFace: (spec) => new FontFace(spec.family, spec.source, spec.descriptors),
    // load() is neither awaited nor caught (elements/src/_themes/themes.ts:201): a failed download is an unhandled
    // rejection.
    load: (face) => void face.load(),
    add: (face) => void document.fonts.add(face),
    ready: () => document.fonts.ready,
  });
  return documentLoader;
}
