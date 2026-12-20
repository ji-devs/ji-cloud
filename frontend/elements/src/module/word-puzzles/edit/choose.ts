import { LitElement, html, css, customElement, property } from "lit-element";

/**
 * The mini illustrations from the "Choose a game" screen. Slotted into `choose-mode-option` and
 * shown only while the CDN images (`module/word-puzzles/edit/choose/*.png`) are missing.
 */
@customElement("wp-choose-illustration")
export class ChooseIllustration extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: block;
                    font-family: Poppins, sans-serif;
                }
                .ws {
                    display: grid;
                    grid-template-columns: repeat(7, 30px);
                    gap: 2px;
                    padding: 10px;
                    background: white;
                    border-radius: 14px;
                }
                .ws span {
                    width: 30px;
                    height: 30px;
                    display: grid;
                    place-content: center;
                    font-size: 16px;
                    font-weight: 600;
                    color: #192150;
                    background: white;
                }
                .ws span.a {
                    background: #c8dafc;
                }
                .ws span.b {
                    background: #f9c6dc;
                }
                .cw {
                    display: grid;
                    grid-template-columns: repeat(5, 40px);
                    padding: 10px;
                }
                .cw span {
                    width: 40px;
                    height: 40px;
                }
                .cw span.sq {
                    position: relative;
                    width: 36px;
                    height: 36px;
                    display: grid;
                    place-content: center;
                    font-size: 17px;
                    font-weight: 700;
                    color: #192150;
                    background: white;
                    border: 2px solid #5662a3;
                }
                .cw .n {
                    position: absolute;
                    left: 3px;
                    top: 1px;
                    font-size: 9px;
                    color: #5662a3;
                }
            `,
        ];
    }

    @property()
    mode: string = "word-search";

    render() {
        if (this.mode === "crossword") {
            // 5 × 5: CANDLE down from the top, DREIDEL across the middle
            const cells: Array<string | null> = [
                null, null, "1C", null, null,
                null, null, "A", null, null,
                "2D", "R", "N", "", "",
                null, null, "D", null, null,
                null, null, "L", null, null,
            ];
            return html`<div class="cw" aria-hidden="true">
                ${cells.map((c) => {
                    if (c === null) return html`<span></span>`;
                    const n = /^\d/.test(c) ? c[0] : "";
                    const letter = n ? c.slice(1) : c;
                    return html`<span class="sq">${n ? html`<span class="n">${n}</span>` : ""}${letter}</span>`;
                })}
            </div>`;
        }
        const rows = ["DREIDEL", "XQMBPOA", "LATKESN", "TWQGELT"];
        const cls = (r: number, c: number) => (r === 0 ? "a" : r === 2 && c < 6 ? "b" : "");
        return html`<div class="ws" aria-hidden="true">
            ${rows.map((row, r) =>
                [...row].map((ch, c) => html`<span class=${cls(r, c)}>${ch}</span>`)
            )}
        </div>`;
    }
}
