// No menus of the browser in the players (frontend/apps/crates/utils/src/block_context_menu.rs).
//
// Consumers: the start of every player bundle (asset/play and module/*/play). Cases: block-context-menu.test.ts.

/**
 * For the life of the page. Safari on an iPad opens its menus of a picture, a link or a selected word on a long press, without
 * the event. `selectText`: a page with texts to read lets them be selected; an activity does not.
 */
export function blockContextMenuGlobally({ selectText }: { readonly selectText: boolean }): void {
  const { style } = document.documentElement;
  style.setProperty("-webkit-touch-callout", "none");
  if (!selectText) {
    // The browsers let a text field be used all the same.
    style.setProperty("-webkit-user-select", "none");
    style.setProperty("user-select", "none");
  }
  window.addEventListener("contextmenu", (event) => {
    event.preventDefault();
  });
}
