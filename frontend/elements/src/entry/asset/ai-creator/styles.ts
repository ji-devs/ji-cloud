import { css, html, TemplateResult } from "lit-element";

/** The AI Creator's colours (§7.2 of the spec) */
export const aiCreatorVars = css`
    :host {
        --ai-blue: #5590fc;
        --ai-yellow: #fed657;
        --ai-red: #fd6b71;
        --ai-navy: #192150;
        --ai-page: #6ca1fc;
        --ai-fill: #e7f0fe;
        --ai-fill-2: #f3f8fe;
        --ai-border: #d3ddea;
        --ai-border-2: #afcbf4;
        --ai-link: #2565d5;
        --ai-green: #46ba6f;
        --ai-chip-text: #2040a3;
        font-family: Poppins, sans-serif;
        color: var(--ai-navy);
    }
`;

/** Text with **bold** parts, safely (no HTML from the text) */
export function richText(text: string): TemplateResult {
    const parts = (text || "").split("**");
    return html`${parts.map((part, i) => (i % 2 === 1 ? html`<strong>${part}</strong>` : part))}`;
}

export const sparkle = html`<svg viewBox="0 0 24 24" aria-hidden="true" width="20" height="20">
    <path
        fill="currentColor"
        d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9L12 2zm6.5 11l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9.9-2.6z"
    />
</svg>`;
