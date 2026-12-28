// The styles of the printed cards. They are text and no CSS module, because the print frame is a document of its own that
// has none of the page's stylesheets: the page's tokens in it would change the print.
//
// Owns: the styles of elements/src/module/_groups/cards/edit/print/{list,single,double}.ts and, for their icon and logo,
// of core/icon/fa-icon.ts and core/images/ui.ts. The colour names (--dark-gray-6, --dark-gray-4) had no value in the old
// print frame either, which leaves the text black.
// Consumers: cards.tsx. Cases: print.test.tsx.

const LIST = `
.printList { width: 100%; display: block; }
.printCards { --border: dashed 1px #a1a8ad; text-align: center; }
`;

const HOSTS = `
.printSingle {
  display: inline-grid;
  grid-template-rows: 20px 30vw;
  border-right: var(--border);
  width: 45vw;
  margin: 20px 0 2px;
}
.printDouble {
  display: inline-grid;
  grid-template-rows: 20px 30vw;
  border-right: var(--border);
  margin-top: 20px;
}
`;

const CARD = `
.singleCard {
  border-top: var(--border);
  border-bottom: var(--border);
  display: grid;
  grid-template-rows: 1fr min-content;
  padding: 8px;
  break-inside: avoid;
}
/* Two cards stand beside each other: one line between them is enough to cut along. */
.printSingle:nth-child(odd) > .singleCard { border-left: var(--border); }
.doubleCard {
  display: grid;
  grid-template-columns: 45vw 45vw;
  grid-auto-rows: minmax(0, 1fr);
  border-top: var(--border);
  border-bottom: var(--border);
  border-left: var(--border);
}
.cardSide {
  display: grid;
  grid-template-rows: 1fr min-content;
  padding: 8px;
  break-inside: avoid;
}
.cardSideFirst { border-right: solid 1px #a1a8ad; }
.text, .image { grid-row: 1 / -1; place-self: center; }
.text { font-size: 40px; color: var(--dark-gray-6); }
.image { max-width: 100%; max-height: 100%; }
.signature {
  display: flex;
  align-items: center;
  column-gap: 5px;
  font-size: 10px;
  font-weight: 500;
  color: var(--dark-gray-4);
}
.logo { height: 10px; filter: grayscale(1); }
`;

const ICON = `
.scissors {
  color: #a1a8ad;
  justify-self: end;
  transform: translate(10px, -10px) rotate(90deg);
}
.scissors > i {
  font-family: "Font Awesome 6 Pro";
  -webkit-font-smoothing: antialiased;
  display: var(--fa-display, inline-block);
  font-style: normal;
  font-variant: normal;
  line-height: 1;
  text-rendering: auto;
  font-weight: 900;
}
.scissors > i::before { content: var(--glyph); }
`;

/** The image inside an ImgUi takes its size from the element around it. */
export const LOGO_IMAGE_CSS = `
.logo > img {
  display: inherit;
  width: inherit;
  height: inherit;
  max-width: inherit;
  max-height: inherit;
  object-fit: inherit;
  object-position: inherit;
}
`;

export const PRINT_CARDS_CSS = LIST + HOSTS + CARD + ICON + LOGO_IMAGE_CSS;
