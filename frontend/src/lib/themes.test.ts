// Themes and fonts against the real config files, the generated ThemeId and the goldens captured from the legacy stack
// (src/contract/wire/fixtures/theme-root-vars.json and font-faces.json).
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { PanicError, type ThemeId } from "../contract/index";
import {
  cardsPrintFontFamily,
  createFontLoader,
  DEFAULT_THEME_ID,
  fontConfigs,
  fontFaceSpec,
  fontFamilyNames,
  fontFileUrl,
  fontsUsed,
  hexNumberToRgb,
  hexStringToNumber,
  printFontNames,
  rgbToHsl,
  textEditorFontMenu,
  THEME_ID_STR,
  THEME_IDS,
  themeColors,
  themeConfig,
  themeConfigs,
  themeIdStr,
  themeLabel,
  themeOptionIconPath,
  themePremium,
  themeRootVars,
  themeTextEditorFonts,
  wysiwygThemeVars,
  type FontFaceSpec,
} from "./themes";

const SRC = path.resolve(__dirname, "..");
const CONFIG = path.resolve(SRC, "../config");
const FIXTURES = path.join(SRC, "contract/wire/fixtures");
const readJson = (file: string): unknown => JSON.parse(fs.readFileSync(file, "utf8"));
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const rawThemes = readJson(path.join(CONFIG, "themes.json"));
if (!isRecord(rawThemes)) throw new Error("themes.json");

describe("ThemeId table", () => {
  it("THEME_IDS is the generated ThemeId union in declaration order (ThemeId::iter())", () => {
    const types = fs.readFileSync(path.join(SRC, "contract/generated/types.ts"), "utf8");
    const union = /export type ThemeId = ([^;]+);/.exec(types)?.[1] ?? "";
    expect(THEME_IDS).toEqual([...union.matchAll(/"([^"]+)"/g)].map((m) => m[1]));
  });

  it("the id strings are strum kebab-case with the three serialize overrides of body.rs", () => {
    const overrides: Partial<Record<ThemeId, string>> = {
      TuBishvat: "tubishvat",
      PassoveMatza: "passover-matza",
      Valentine: "valentine_s-day",
    };
    const body = fs.readFileSync(path.resolve(SRC, "../../shared/rust/src/domain/module/body.rs"), "utf8");
    expect(body).toContain('#[strum(serialize = "tubishvat")]\n    TuBishvat');
    expect(body).toContain('#[strum(serialize = "passover-matza")]\n    PassoveMatza');
    expect(body).toContain('#[strum(serialize = "valentine_s-day")]\n    Valentine');
    for (const id of THEME_IDS) {
      const kebab = id.replace(/(?<=[a-z0-9])([A-Z])/g, "-$1").toLowerCase();
      expect(themeIdStr(id)).toBe(overrides[id] ?? kebab);
    }
  });

  it("every ThemeId has a theme in themes.json and every theme a ThemeId", () => {
    expect(new Set(Object.values(THEME_ID_STR))).toEqual(new Set(Object.keys(rawThemes)));
    for (const id of THEME_IDS) expect(themeConfig(id).id).toBe(themeIdStr(id));
    expect(DEFAULT_THEME_ID).toBe("Blank");
  });
});

describe("lookups", () => {
  it("themeConfigs reads the file as it is", () => {
    expect(JSON.parse(JSON.stringify(themeConfigs()))).toEqual(rawThemes);
    expect(Object.keys(fontConfigs())).toEqual(Object.keys(readJson(path.join(CONFIG, "fonts.json")) as object));
  });

  it("colours, premium, label, editor fonts", () => {
    expect(themeColors("Blank")).toEqual([
      { r: 0x27, g: 0x27, b: 0x27, a: 255 },
      { r: 255, g: 255, b: 255, a: 255 },
      { r: 0x27, g: 0x27, b: 0x27, a: 255 },
      { r: 0x38, g: 0x7a, b: 0xf4, a: 255 },
    ]);
    expect(themePremium("Blank")).toBe(false);
    expect(themePremium("WinterSnow")).toBe(true);
    expect(themeLabel("WinterSnow")).toBe("Winter Wonder");
    expect(themeTextEditorFonts("HappyBrush")).toEqual([
      "Frank Ruhl Libre - Medium, Roboto Slab - Medium",
      "Shesek FM Regular, Caveat - Medium",
    ]);
  });

  it("the text editor's font menu: fontList and every fonts.json name, by lowercased name", () => {
    const menu = textEditorFontMenu("Chalkboard");
    expect(menu).toHaveLength(themeTextEditorFonts("Chalkboard").length + fontFamilyNames().length);
    const lower = menu.map((f) => f.toLowerCase());
    expect(lower).toEqual([...lower].sort());
    // No two entries share a lowercased name, so the HashMap order the Rust sort started from cannot show.
    for (const id of THEME_IDS) {
      const keys = textEditorFontMenu(id).map((f) => f.toLowerCase());
      expect(new Set(keys).size).toBe(keys.length);
    }
  });

  it("cards print fonts and the print elements' split", () => {
    expect(cardsPrintFontFamily("Blank")).toBe("'Alef-Regular'");
    expect(cardsPrintFontFamily("HappyBrush")).toBe("'Assistant-Regular','OpenSans-Regular'");
    expect(printFontNames("'Assistant-Regular','OpenSans-Regular'")).toEqual(["Assistant-Regular", "OpenSans-Regular"]);
    expect(printFontNames("'Shesek FM Regular', 'Caveat - Medium'")).toEqual(["Shesek FM Regular", "Caveat - Medium"]);
  });

  it("cards print font: an index past fontFamilies is the Rust index panic", () => {
    const blank = themeConfig("Blank");
    const broken = { blank: { ...blank, fontFamilies: ["'A'", "'B'"], cards: { ...blank.cards, fontFamily: 2 } } };
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => cardsPrintFontFamily("Blank", broken)).toThrow(PanicError);
    expect(() => cardsPrintFontFamily("Blank", broken)).toThrow("index out of bounds: the len is 2 but the index is 2");
    expect(errors).toHaveBeenCalledWith("panicked: index out of bounds: the len is 2 but the index is 2");
    expect(cardsPrintFontFamily("Blank", { blank: { ...broken.blank, cards: { ...blank.cards, fontFamily: 1 } } })).toBe("'B'");
    errors.mockRestore();
  });

  it("media paths", () => {
    expect(themeOptionIconPath("Valentine", false)).toBe("theme/valentine_s-day/icon.jpg");
    expect(themeOptionIconPath("Jigzi", true, "cards")).toBe("theme/jigzi/icon-cards-hover.jpg");
  });
});

describe("colour arithmetic (ts-utils/hex.ts)", () => {
  it("hexStringToNumber skips non-hex characters and a leading 0x", () => {
    expect(hexStringToNumber("#387AF4")).toBe(0x387af4);
    expect(hexStringToNumber("0x00ff00")).toBe(0x00ff00);
    expect(hexNumberToRgb(0x387af4)).toEqual([0x38, 0x7a, 0xf4]);
  });
  it("rgbToHsl rounds to one decimal", () => {
    expect(rgbToHsl(255, 255, 255)).toEqual([0, 0, 100]);
    expect(rgbToHsl(0x38, 0x7a, 0xf4)).toEqual([218.9, 89.5, 58.8]);
    expect(rgbToHsl(255, 0, 128)).toEqual([329.9, 100, 50]);
  });
});

describe("CSS custom properties", () => {
  it("every theme's textEditor lists h1, h2, p1, p2 in that order (setRootVars walks the key order)", () => {
    for (const theme of Object.values(rawThemes)) {
      if (!isRecord(theme) || !isRecord(theme["textEditor"])) throw new Error("theme");
      expect(Object.keys(theme["textEditor"]).filter((k) => k !== "fontList")).toEqual(["h1", "h2", "p1", "p2"]);
    }
  });

  it("themeRootVars equals the legacy stack <html> inline properties, in order", () => {
    const golden = readJson(path.join(FIXTURES, "theme-root-vars.json"));
    if (!isRecord(golden)) throw new Error("golden");
    expect(themeRootVars()).toEqual(golden["vars"]);
    expect(themeRootVars()).toHaveLength(72 * 26);
  });

  it("PB-Q-text-20: purim-sweets p1 writes the string undefined", () => {
    const vars = new Map(themeRootVars());
    expect(vars.get("--theme-purim-sweets-p1-font-family")).toBe("undefined");
    expect(new Map(wysiwygThemeVars("PurimSweets")).get("--p1-font")).toBe("undefined");
  });

  it("wysiwygThemeVars (wysiwyg-theme.ts)", () => {
    const theme = themeConfig("Chalkboard");
    const h1 = theme.textEditor.h1;
    const vars = wysiwygThemeVars("Chalkboard");
    expect(vars.map(([k]) => k)).toEqual(
      ["h1", "h2", "p1", "p2"].flatMap((el) => [`--${el}-color`, `--${el}-font`, `--${el}-font-size`]),
    );
    expect(vars.slice(0, 3)).toEqual([
      ["--h1-color", theme.colors[h1.fontColor]],
      ["--h1-font", theme.fontFamilies[h1.fontFamily]],
      ["--h1-font-size", `${h1.fontSize}rem`],
    ]);
  });
});

describe("fonts", () => {
  type Face = { spec: FontFaceSpec; loaded: boolean };
  const fakeHost = () => {
    const added: Face[] = [];
    return {
      added,
      host: {
        createFace: (spec: FontFaceSpec): Face => ({ spec, loaded: false }),
        load: (face: Face) => {
          face.loaded = true;
        },
        add: (face: Face) => {
          added.push(face);
        },
        ready: () => Promise.resolve(),
      },
    };
  };
  // The browser reports unicode-range with leading zeros dropped (U+0590 -> U+590).
  const normalizeRange = (range: string): string => range.replace(/U\+0+(?=[0-9A-F])/gi, "U+").replace(/-0+(?=[0-9A-F])/gi, "-");

  it("loadAllFonts creates the faces the legacy stack has, with the same files", async () => {
    const golden = readJson(path.join(FIXTURES, "font-faces.json"));
    if (!isRecord(golden) || !Array.isArray(golden["faces"])) throw new Error("golden");
    const { host, added } = fakeHost();
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    await createFontLoader(host).loadAllFonts();
    expect(log).toHaveBeenCalledWith("fonts are ready!");
    expect(added.every((f) => f.loaded)).toBe(true);
    expect(added.map((f) => ({ family: f.spec.family, unicodeRange: normalizeRange(f.spec.descriptors.unicodeRange ?? "U+0-10FFFF") }))).toEqual(golden["faces"]);
    // The golden holds the requested paths after the media origin; several fonts share a file.
    const files = new Set(added.map((f) => /url\(https?:\/\/[^/]+\/(ui\/fonts\/[^)]+)\)/.exec(f.spec.source)?.[1]));
    expect([...files].sort()).toEqual(golden["requests"]);
  });

  it("a name is loaded once per loader across calls; ready is awaited on every call", async () => {
    const { host, added } = fakeHost();
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const loader = createFontLoader(host);
    await loader.loadFonts(["Caveat - Medium"]);
    await loader.loadFonts(["Caveat - Medium"]);
    expect(added).toHaveLength(1);
    expect(log).toHaveBeenCalledTimes(2);
  });

  it("the fonts of an activity load first; the others wait until a text uses them", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    // "Alef-regular" is "Alef-Regular" in the theme.
    const used = fontsUsed(JSON.stringify({ text: { children: [{ font: "Caveat - Medium" }] } }), "Blank");
    expect(used).toEqual(["Shesek FM Regular", "Caveat - Medium", ...used.filter((name) => /^alef-(regular|bold)$/i.test(name))]);
    expect(used).toHaveLength(4);
    expect(fontsUsed(JSON.stringify({ font: "'RubikDirt', 'Tinos-Regular'" }), "Blank")).not.toContain("Rubik");
    expect(fontsUsed(JSON.stringify({ font: "'RubikDirt', 'Tinos-Regular'" }), "Blank")).toEqual(expect.arrayContaining(["RubikDirt", "Tinos-Regular"]));
    const { host, added } = fakeHost();
    const loader = createFontLoader(host);
    await loader.loadFontsFirst(used);
    expect(added.filter((face) => face.loaded).map((face) => face.spec.family)).toEqual(used);
    expect(added.map((face) => face.spec.family).sort()).toEqual(fontFamilyNames().sort());
  });

  it("legacy behavior: a name repeated within one call creates one face per occurrence (filter ran before queueing)", async () => {
    const { host, added } = fakeHost();
    vi.spyOn(console, "log").mockImplementation(() => {});
    await createFontLoader(host).loadFonts(["Caveat - Medium", "Caveat - Medium"]);
    expect(added.map((f) => f.spec.family)).toEqual(["Caveat - Medium", "Caveat - Medium"]);
  });

  it("PB-T050C1-001: an unknown name throws after being queued; later names in the call are not loaded", () => {
    const { host, added } = fakeHost();
    const loader = createFontLoader(host);
    expect(() => loader.loadFonts(["Shesek FM Regular", "Alef-Regular", "Caveat - Medium"])).toThrow(TypeError);
    expect(added.map((f) => f.spec.family)).toEqual(["Shesek FM Regular"]);
    // Queued anyway: a second call does not throw for it again.
    vi.spyOn(console, "log").mockImplementation(() => {});
    expect(() => loader.loadFonts(["Alef-Regular"])).not.toThrow();
  });

  it("FontFace arguments: url(...) format('...'), unicodeRange only when non-empty", () => {
    expect(fontFaceSpec("A", { file: "a/b.woff2", format: "woff2", range: "U+0590-05FF" }, "http://m")).toEqual({
      family: "A",
      source: "url(http://m/ui/fonts/a/b.woff2) format('woff2')",
      descriptors: { unicodeRange: "U+0590-05FF" },
    });
    expect(fontFaceSpec("A", { file: "a.ttf", format: "truetype", range: "" }, "http://m").descriptors).toEqual({});
    expect(fontFileUrl("x.ttf", "https://media.jigzi.org")).toBe("https://media.jigzi.org/ui/fonts/x.ttf");
  });
});
