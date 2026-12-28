// The categories of the Assess & Review theme picker (shared/rust/src/domain/jig/assess_review/themes.rs).
//
// Owns: which category a theme is in. Its label and its plan are themes.json's, which the old table copied; its
// place in the list is the order of THEME_IDS. Consumers: the Assess & Review pages of the JIG editor.
// Checked by: assess-review-themes.test.ts against the Rust source.
import type { ThemeId } from "../contract/index";
import { THEME_ID_STR, THEME_IDS, themeLabel, themePremium } from "./themes";

/** ThemeCategory::ALL, in tab order. */
const CATEGORIES: readonly { readonly label: string; readonly themes: readonly ThemeId[] }[] = [
  {
    label: "Holidays",
    themes: [
      "RoshHashana", "RoshHashanah", "AppleWithHoney", "Pomegranate", "YomKippur", "HappySukkot", "Sukkot",
      "TuBishvat", "IlluminatingHanukkah", "Chanukah", "ChanukahLights", "Purim", "PurimFeast", "PurimSweets",
      "HappyPassover", "PassoveMatza", "PassoverSeder", "LagBaOmer", "HappyShavuot", "ShavuotDishes", "ShavuotFields",
      "Israel",
    ],
  },
  {
    label: "Jewish life & Israel",
    themes: [
      "Iml", "HebrewReading", "JewishText", "ShabbatShalom", "OurIsrael", "JerusalemCity", "JerusalemWall",
      "NoahsArk", "GardenOfEden", "JewishStories",
    ],
  },
  {
    label: "Seasons & nature",
    themes: [
      "LovelySpring", "Spring", "Flowers", "Nature", "WatermelonSummer", "SummerPool", "ExcitingFall", "Autumn",
      "WinterSnow", "IceAge", "Camping", "Jungle", "OurPlanet",
    ],
  },
  {
    label: "Fun & adventure",
    themes: [
      "Comix", "Surreal", "Abstract", "Graffiti", "SillyMonsters", "DinoGames", "LostInSpace", "Space",
      "HappyBirthday", "Valentine", "Theater", "Sport", "Travel",
    ],
  },
  {
    label: "Classroom",
    themes: [
      "Chalkboard", "MyNotebook", "BackToSchool", "BackToSchoolYouth", "MyWorkspace", "NumberGames", "WonderLab",
    ],
  },
  {
    label: "Basics",
    themes: [
      "Blank", "Jigzi", "JigziGreen", "JigziBlue", "JigziRed", "Denim", "HappyBrush",
    ],
  },
];

export const THEME_CATEGORY_LABELS: readonly string[] = CATEGORIES.map(({ label }) => label);

export interface ThemeOption {
  readonly themeId: ThemeId;
  /** The kebab-case id of media paths. */
  readonly id: string;
  readonly label: string;
  readonly category: string;
  readonly premium: boolean;
}

/** theme_info */
export function themeOption(themeId: ThemeId): ThemeOption {
  return {
    themeId,
    id: THEME_ID_STR[themeId],
    label: themeLabel(themeId),
    category: CATEGORIES.find(({ themes }) => themes.includes(themeId))?.label ?? "",
    premium: themePremium(themeId),
  };
}

/** THEMES */
export function themeOptions(): readonly ThemeOption[] {
  return THEME_IDS.map(themeOption);
}
