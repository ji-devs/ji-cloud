// Prints the cards of a card module, in the layout its kind gives: one card per side, or both sides together.
//
// Owns: print (components/src/module/_common/edit/jig/post_preview/print/cards.rs) and the font loading of the
// module-card-print-* elements (elements/src/module/_groups/cards/edit/print/single.ts:69-77).
// Consumers: actions.ts. Cases: print.test.tsx.
import { render } from "@solidjs/web";
import { For } from "solid-js";
import type { CardContent, CardPair, ThemeId } from "../../../../../../contract/index";
import { moduleImageUrl } from "../../../../../../lib/path";
import { cardsPrintFontFamily, createFontLoader, printFontNames, type FontLoader } from "../../../../../../lib/themes";
import type { CardsPrint } from "../../../entry/strategy";
import { ModuleCardPrintDouble } from "./module-card-print-double";
import { ModuleCardPrintList } from "./module-card-print-list";
import { ModuleCardPrintSingle } from "./module-card-print-single";
import { printInFrame, type PrintWindow } from "./print";
import { PRINT_CARDS_CSS } from "./print-styles";
import type { PrintSide } from "./types";

// External contract: Font Awesome's hosted stylesheet, for the scissors (ui/fa-icon/fa-icon.tsx has the page's).
const FONT_AWESOME_STYLESHEET = "https://ka-p.fontawesome.com/releases/v6.1.1/css/pro.min.css?token=da13958c29";

export interface PrintedCards {
  readonly layout: CardsPrint<never>["layout"];
  /** One or two sides per card. */
  readonly cards: readonly (readonly PrintSide[])[];
}

function printSide(content: CardContent): PrintSide {
  if ("Text" in content) return { card: content.Text, kind: "text" };
  const { Image: image } = content;
  return { card: image === null ? "" : moduleImageUrl(image.lib, image.kind, "Resized", image.id), kind: "image" };
}

/** The cards as they are printed. */
export function printedCards(pairs: readonly CardPair[], layout: PrintedCards["layout"]): PrintedCards {
  const sides = pairs.map((pair) => pair.map(({ card_content }) => printSide(card_content)));
  return { layout, cards: layout === "double" ? sides : sides.flatMap((pair) => pair.map((side) => [side])) };
}

function frameFonts(view: PrintWindow): FontLoader {
  return createFontLoader<FontFace>({
    createFace: (spec) => new view.FontFace(spec.family, spec.source, spec.descriptors),
    load: (face) => void face.load(),
    add: (face) => void view.document.fonts.add(face),
    ready: () => view.document.fonts.ready,
  });
}

/** Every card asks for the fonts; one that fonts.json does not have ends its card's request, as an unhandled rejection. */
async function loadCardFonts(loader: FontLoader, names: readonly string[]): Promise<void> {
  await loader.loadFonts(names);
}

/** Fills the frame's document with the cards; gives what removes them. */
export function fillWithCards(page: Document, { layout, cards }: PrintedCards, fonts: string): () => void {
  const stylesheet = page.createElement("link");
  stylesheet.type = "text/css";
  stylesheet.rel = "stylesheet";
  stylesheet.href = FONT_AWESOME_STYLESHEET;
  const style = page.createElement("style");
  style.textContent = PRINT_CARDS_CSS;
  page.head.append(stylesheet, style);
  return render(
    () => (
      <ModuleCardPrintList>
        <For each={cards}>
          {([first, second]) =>
            layout === "double" && second !== undefined && first !== undefined ? (
              <ModuleCardPrintDouble sideA={first} sideB={second} fonts={fonts} />
            ) : (
              first !== undefined && <ModuleCardPrintSingle side={first} fonts={fonts} />
            )
          }
        </For>
      </ModuleCardPrintList>
    ),
    page.body,
  );
}

/** Prints the cards in the first font list of the theme's cards. */
export function printCards(pairs: readonly CardPair[], layout: PrintedCards["layout"], theme: ThemeId): void {
  const fonts = cardsPrintFontFamily(theme);
  const printed = printedCards(pairs, layout);
  void printInFrame((view) => {
    const remove = fillWithCards(view.document, printed, fonts);
    const loader = frameFonts(view);
    for (const _card of printed.cards) void loadCardFonts(loader, printFontNames(fonts));
    return remove;
  });
}
