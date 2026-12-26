// The help chat in the corner of the page, which HubSpot's script of the live site shows.
//
// Owns: when it is there. Consumer: the home page. Cases: chat.test.ts.
// External contract: window.HubSpotConversations.widget, and the functions of window.hsConversationsOnReady, which run once
// it exists (HubSpot's conversations SDK). The page (backend/pages/templates/spa.html) tells the script not to show the chat
// by itself.
import { routedEffect } from "./routed";

interface ChatWidget {
  load(): void;
  remove(): void;
}

declare global {
  interface Window {
    HubSpotConversations?: { readonly widget: ChatWidget };
    hsConversationsOnReady?: (() => void)[];
  }
}

/** Shows the chat while `isWanted`, and takes it away with the calling component. */
export function showChatWhile(isWanted: () => boolean): void {
  let wanted = false;
  const update = (): void => {
    const widget = window.HubSpotConversations?.widget;
    if (wanted) widget?.load();
    else widget?.remove();
  };
  if (window.HubSpotConversations === undefined) window.hsConversationsOnReady = [...(window.hsConversationsOnReady ?? []), update];
  routedEffect(isWanted, (now) => {
    wanted = now;
    update();
    return () => {
      wanted = false;
      update();
    };
  });
}
