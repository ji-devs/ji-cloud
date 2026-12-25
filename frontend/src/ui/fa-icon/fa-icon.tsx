// A Font Awesome icon by its class pair, "fa-solid fa-check" (elements/src/core/icon/fa-icon.ts). The glyph comes from
// icons.ts (icon name -> code point), the font from Font Awesome's hosted stylesheet, which each bundle's start requests (loadFontAwesome).
// Consumers: nearly every component. Cases: C-3p-3p-fontawesome.
//
// The inner <i> carries no Font Awesome class: inside the old shadow root the hosted stylesheet's classes never
// applied, and here they would.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import { FA_ICON_CODES } from "./icons";
import styles from "./fa-icon.module.css";

// External contract: Font Awesome's hosted Pro stylesheet, with the kit token the pages already use (fa-icon.ts:4-5).
const STYLESHEET = "https://ka-p.fontawesome.com/releases/v6.1.1/css/pro.min.css?token=da13958c29";

const CODES: ReadonlyMap<string, string> = new Map(Object.entries(FA_ICON_CODES));

/**
 * Requests the Font Awesome stylesheet. Called once, first, by the start of every bundle except legacy/play and
 * module/legacy/edit, whose element bundles have no icon (elements/src/_bundles): the page asks for it as it loads,
 * whether it shows an icon or not (fa-icon.ts:7-18). A module may not do it on import.
 */
export function loadFontAwesome(): void {
  const link = document.createElement("link");
  link.type = "text/css";
  link.rel = "stylesheet";
  link.href = STYLESHEET;
  document.head.appendChild(link);
}

/** The glyph and its two duotone layers as CSS strings; an unknown icon has none and shows nothing (fa-icon.ts:81-109). */
export function iconGlyphs(icon: string): JSX.CSSProperties {
  const code = CODES.get(icon.split(" ")[1] ?? "");
  if (code === undefined) return {};
  const glyph = String.fromCodePoint(Number.parseInt(code, 16));
  if (!icon.startsWith("fa-duotone")) return { "--glyph": JSON.stringify(glyph) };
  return { "--glyph": JSON.stringify(`${glyph}\ufe01`), "--glyph-secondary": JSON.stringify(`${glyph}\ufe02`) };
}

export interface FaIconProps {
  /** Style and name, "fa-regular fa-pen". */
  icon?: string | undefined;
  host?: HostProps | undefined;
}

export function FaIcon(props: FaIconProps): JSX.Element {
  const root = hostAttrs("FaIcon", styles["host"], () => props.host);
  return (
    <span {...root} data-icon={props.icon ?? ""}>
      {/* The white space at the edges of the old template (elements/src/core/icon/fa-icon.ts:87-108). */}
      {" "}
      <i class={styles["icon"]} style={iconGlyphs(props.icon ?? "")} />
      {" "}
    </span>
  );
}
