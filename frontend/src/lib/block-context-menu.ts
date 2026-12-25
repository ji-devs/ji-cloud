// No context menu in the players (frontend/apps/crates/utils/src/block_context_menu.rs).
//
// Consumers: the start of every player bundle (asset/play and module/*/play). Cases: block-context-menu.test.ts.

/** block_context_menu_globally: for the life of the page. */
export function blockContextMenuGlobally(): void {
  window.addEventListener("contextmenu", (event) => {
    event.preventDefault();
  });
}
