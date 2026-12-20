import { html, svg, css } from "lit-element";
import { mediaUi } from "@utils/path";

/** Controls report through one event, `wp-action`, read by the Rust state (`events.rs`). */
export interface WordAction {
    kind: string;
    value?: string;
    index?: number;
    number?: number;
    flag?: boolean;
}

export function emitAction(el: HTMLElement, action: WordAction) {
    el.dispatchEvent(
        new CustomEvent("wp-action", { detail: action, bubbles: true, composed: true })
    );
}

/** A typed key: a letter, "Backspace" or an arrow key name. */
export function emitKey(el: HTMLElement, key: string) {
    el.dispatchEvent(
        new CustomEvent("wp-key", { detail: { key }, bubbles: true, composed: true })
    );
}

export const prefersReducedMotion = () =>
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

let hebrewFontQueued = false;

/**
 * Hebrew puzzles use Noto Sans Hebrew, loaded from the media CDN like the theme fonts
 * (`ui/fonts/...`). Until it is uploaded, text falls back to Assistant, then the system font.
 * It is not in `config/fonts.json` so it doesn't join the text editor's font list.
 */
export function loadHebrewFont() {
    if (hebrewFontQueued || typeof FontFace === "undefined") return;
    hebrewFontQueued = true;
    const url = mediaUi("fonts/Noto_Sans_Hebrew/NotoSansHebrew-Variable.ttf");
    const face = new FontFace("Noto Sans Hebrew", `url(${url}) format('truetype')`, {
        unicodeRange: "U+0590-05FF, U+FB1D-FB4F",
        weight: "100 900",
    });
    face.load()
        .then(() => document.fonts.add(face))
        .catch(() => {
            /* not on the CDN yet: the fallback fonts are used */
        });
}

export const fontStyles = css`
    /* the stage sets --wp-font for Hebrew; custom properties reach every shadow root */
    :host {
        font-family: var(--wp-font, Poppins, sans-serif);
    }
    :host([lang="he"]),
    :host([rtl]) {
        font-family: var(--wp-font, "Noto Sans Hebrew", "Assistant-SemiBold", Poppins, sans-serif);
    }
    @media (prefers-reduced-motion: reduce) {
        * {
            animation: none !important;
            transition: none !important;
        }
    }
`;

const icon = (size: number, body: unknown, stroke = 2) => html`<svg
    width=${size}
    height=${size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width=${stroke}
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
>
    ${body}
</svg>`;

export const speakerIcon = (size = 20, filled = false) =>
    icon(
        size,
        svg`<path d="M11 5 6 9H3v6h3l5 4z" fill=${filled ? "currentColor" : "none"}></path><path d="M15.5 8.5a5 5 0 0 1 0 7"></path><path d="M18.5 5.5a9 9 0 0 1 0 13"></path>`
    );
export const checkIcon = (size = 16) =>
    icon(size, svg`<path d="M5 12l5 5L20 7"></path>`, 3);
export const bulbIcon = (size = 20) =>
    icon(
        size,
        svg`<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"></path>`
    );
export const backspaceIcon = (size = 22) =>
    icon(
        size,
        svg`<path d="M21 5H9l-6 7 6 7h12z"></path><path d="m12 9 6 6M18 9l-6 6"></path>`
    );
export const starIcon = (size = 36, on = true) => html`<svg
    width=${size}
    height=${size}
    viewBox="0 0 24 24"
    aria-hidden="true"
>
    <path
        d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"
        fill=${on ? "#fdb913" : "#e2e8f0"}
    ></path>
</svg>`;
export const micIcon = (size = 16) =>
    icon(
        size,
        svg`<rect x="9" y="3" width="6" height="11" rx="3"></rect><path d="M5 11a7 7 0 0 0 14 0M12 18v3"></path>`
    );
export const pictureIcon = (size = 16) =>
    icon(
        size,
        svg`<rect x="3" y="5" width="18" height="14" rx="2"></rect><circle cx="9" cy="10" r="1.6"></circle><path d="m21 16-5-5-8 8"></path>`
    );
export const closeIcon = (size = 14) => icon(size, svg`<path d="M6 6l12 12M18 6 6 18"></path>`);
export const refreshIcon = (size = 16) =>
    icon(
        size,
        svg`<path d="M20 11a8 8 0 1 0-2.3 5.7"></path><path d="M20 4v7h-7"></path>`
    );
export const sparkleIcon = (size = 14) =>
    icon(
        size,
        svg`<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"></path>`
    );
export const shuffleIcon = (size = 16) =>
    icon(
        size,
        svg`<path d="M3 6h4l10 12h4M3 18h4l3-3.6M14 9.6 17 6h4"></path><path d="m19 4 2 2-2 2M19 16l2 2-2 2"></path>`
    );
