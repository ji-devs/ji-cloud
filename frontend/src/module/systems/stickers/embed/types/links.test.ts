// The links of the old parsers' own unit tests, whole (components/src/stickers/embed/types/*.rs).
import { describe, expect, it } from "vitest";
import { EMBED_URL_PARSERS, type EmbedHostKind } from "./types";

const TAKEN: Readonly<Partial<Record<EmbedHostKind, readonly string[]>>> = {
  Youtube: [
    "https://www.youtube.com/watch?v=UQosz5VNsjY",
    "https://www.youtube.com/watch?v=UQosz5VNsjY&t=55s",
    "https://youtu.be/UQosz5VNsjY",
    "https://youtu.be/UQosz5VNsjY?t=58",
    '<iframe width="560" height="315" src="https://www.youtube.com/embed/UQosz5VNsjY?start=58" title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>',
    "<iframe width='560' height='315' src='https://www.youtube.com/embed/UQosz5VNsjY?start=58' title='YouTube video player' frameborder='0' allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture' allowfullscreen></iframe>",
    '<iframe src="https://www.youtube.com/embed/UQosz5VNsjY"></iframe>',
    "https://www.youtube.com/embed/UQosz5VNsjY",
    "https://www.youtube.com/shorts/7U-61pjWGKs",
    "https://youtube.com/shorts/7U-61pjWGKs?si=abc",
    "https://m.youtube.com/shorts/7U-61pjWGKs/",
    "https://www.youtube.com/live/7U-61pjWGKs?feature=share",
    "UQosz5VNsjY",
    "https://www.youtube.com/watch?app=desktop&feature=youtu.be&v=7BvLp4VdW1A",
    "https://m.youtube.com/watch?v=0op1YgeiDl8",
    "חשבון פשוטhttps://www.youtube.com/watch?v=lgZtuGgAZvo",
  ],
  Vimeo: [
    "https://vimeo.com/317852618",
    "https://vimeo.com/317852618#t=60s",
    '<iframe src="https://player.vimeo.com/video/317852618?h=7b3f53e9a8" width="640" height="360" frameborder="0" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>',
    "<iframe src=\"https://player.vimeo.com/video/317852618?h=7b3f53e9a8\" width=\"640\" height=\"360\" frameborder=\"0\" allow=\"autoplay; fullscreen; picture-in-picture\" allowfullscreen></iframe>\n            <p><a href=\"https://vimeo.com/317852618\">Rust Compiler Source History Visualization</a> from <a href=\"https://vimeo.com/user1428435\">j27</a> on <a href=\"https://vimeo.com\">Vimeo</a>.</p>",
    '<iframe src="https://player.vimeo.com/video/317852618?h=7b3f53e9a8"></iframe>',
    "https://player.vimeo.com/video/317852618?h=7b3f53e9a8",
    "317852618",
  ],
  GoogleDoc: [
    '<iframe src="https://docs.google.com/document/d/e/2PACX-1vRrrIu56i3JhBHBGDsiWfBNwJT5mMpy4Cv45rxa_jt9qMJvMFSldyeEboMXYaniqNfAdU93rUhVKXQL/pub?embedded=true"></iframe>',
    "https://docs.google.com/document/d/e/2PACX-1vRrrIu56i3JhBHBGDsiWfBNwJT5mMpy4Cv45rxa_jt9qMJvMFSldyeEboMXYaniqNfAdU93rUhVKXQL/pub",
    "2PACX-1vRrrIu56i3JhBHBGDsiWfBNwJT5mMpy4Cv45rxa_jt9qMJvMFSldyeEboMXYaniqNfAdU93rUhVKXQL",
  ],
  GoogleForm: [
    '<iframe src="https://docs.google.com/forms/d/e/1FAIpQLSeTmw5QSosWr6GoE93EPIXsAdzTnnMzRpQMT9XBawEUJVD_SA/viewform?embedded=true" width="640" height="454" frameborder="0" marginheight="0" marginwidth="0">Loading…</iframe>',
    "https://docs.google.com/forms/d/e/1FAIpQLSeTmw5QSosWr6GoE93EPIXsAdzTnnMzRpQMT9XBawEUJVD_SA/viewform?usp=sf_link",
    "1FAIpQLSeTmw5QSosWr6GoE93EPIXsAdzTnnMzRpQMT9XBawEUJVD_SA",
  ],
  GoogleSheet: [
    '<iframe src="https://docs.google.com/spreadsheets/d/e/2PACX-1vQJ_SKKAS4a6sZ8Qyb7SQk1EzXinWx00EBmDciSVTgNoOiYtRCKa3Gifgvfp715PgawB6q_tTc3E5u-/pubhtml?widget=true&amp;headers=false"></iframe>',
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vQJ_SKKAS4a6sZ8Qyb7SQk1EzXinWx00EBmDciSVTgNoOiYtRCKa3Gifgvfp715PgawB6q_tTc3E5u-/pubhtml?widget=true&amp;headers=false",
    "2PACX-1vQJ_SKKAS4a6sZ8Qyb7SQk1EzXinWx00EBmDciSVTgNoOiYtRCKa3Gifgvfp715PgawB6q_tTc3E5u-",
  ],
  GoogleSlide: [
    '<iframe src="https://docs.google.com/presentation/d/e/2PACX-1vRZjr3og_4bSCwmudg9n3Ulpz1KwobzA8y47tChdrZ2RXT1vwuw4eZjJj2e30esmQErbbTerJ4GF4Xc/embed?start=false&loop=true&delayms=3000" frameborder="0" width="960" height="569" allowfullscreen="true" mozallowfullscreen="true" webkitallowfullscreen="true"></iframe>',
    "https://docs.google.com/presentation/d/e/2PACX-1vRZjr3og_4bSCwmudg9n3Ulpz1KwobzA8y47tChdrZ2RXT1vwuw4eZjJj2e30esmQErbbTerJ4GF4Xc/pub?start=true&loop=true&delayms=3000",
    "2PACX-1vRZjr3og_4bSCwmudg9n3Ulpz1KwobzA8y47tChdrZ2RXT1vwuw4eZjJj2e30esmQErbbTerJ4GF4Xc",
  ],
  Quizlet: [
    '<iframe src="https://quizlet.com/603057919/flashcards/embed?i=3rxkfr&x=1jj1" width="1200" height="780" ></iframe>',
    "https://quizlet.com/603057919/flashcards/embed?i=3rxkfr&x=1jj1",
    "603057919",
  ],
};

// The tests of these four were switched off: the parsers take one form of link only.
const SWITCHED_OFF: readonly (readonly [EmbedHostKind, string, boolean])[] = [
  ["Thinglink", '<iframe width="960" height="839" data-original-width="1103" data-original-height="964" src="https://www.thinglink.com/view/scene/1716051937515799205" type="text/html" style="border: none;" webkitallowfullscreen mozallowfullscreen allowfullscreen scrolling="no"></iframe><script async src="//cdn.thinglink.me/jse/responsive.js"></script>', true],
  ["Thinglink", "https://www.thinglink.com/scene/1716051937515799205", true],
  ["Thinglink", "https://www.thinglink.com/scene/17160519375", false],
  ["Thinglink", '<iframe width="1200" height="780"  data-original-width="1920" data-original-height="1080" src="https://www.thinglink.com/card/1460006433054523395" type="text/html" frameborder="0" webkitallowfullscreen mozallowfullscreen allowfullscreen scrolling="no"></iframe>', true],
  ["Thinglink", "https://www.thinglink.com/card/1460006433054523395", true],
  ["Thinglink", "1460006433054523395", true],
  ["Edpuzzle", '<iframe width="1200" height="780" src="https://edpuzzle.com/embed/media/60da549e8bb4e641682248c4" frameborder="0" allowfullscreen></iframe>', false],
  ["Edpuzzle", "https://edpuzzle.com/embed/media/60da549e8bb4e641682248c4", false],
  ["Edpuzzle", "60da549e8bb4e641682248c4", false],
  ["Puzzel", "<iframe src='https://puzzel.org/en/crossword/embed?p=-Mcv2dXz8i0Xj9YWeLfN' width=\"1200\" height=\"780\"  frameborder='0'></iframe>", false],
  ["Puzzel", "https://puzzel.org/en/crossword/embed?p=-Mcv2dXz8i0Xj9YWeLfN", false],
  ["Puzzel", "-Mcv2dXz8i0Xj9YWeLfN", false],
  ["Sutori", '<iframe src="https://www.sutori.com/en/story/timeline-of-israel-and-water--Fio6iy8J3qStAa3s6pRjWV7R/embed" width="1200" height="780"  frameborder="0" allowfullscreen></iframe>', true],
  ["Sutori", "https://www.sutori.com/en/story/timeline-of-israel-and-water--Fio6iy8J3qStAa3s6pRjWV7R/embed", true],
  ["Sutori", "timeline-of-israel-and-water--Fio6iy8J3qStAa3s6pRjWV7R", true],
];

describe("links of the old unit tests", () => {
  it.each(Object.keys(TAKEN) as (keyof typeof TAKEN)[])("%s takes every link of its list", (kind) => {
    const links = TAKEN[kind] ?? [];
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) expect(EMBED_URL_PARSERS[kind].tryParse(link).ok, link).toBe(true);
  });

  it.each(["Thinglink", "Edpuzzle", "Puzzel", "Sutori"] satisfies EmbedHostKind[])("%s takes only the links its parser knows", (kind) => {
    const rows = SWITCHED_OFF.filter(([of]) => of === kind);
    expect(rows.length).toBeGreaterThan(0);
    for (const [, link, taken] of rows) expect(EMBED_URL_PARSERS[kind].tryParse(link).ok, link).toBe(taken);
  });
});
