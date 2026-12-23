import { LitElement, html, css, customElement, property } from "lit-element";
import { live } from "lit-html/directives/live";

@customElement("sidebar-widget-dual-list-input")
export class _ extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: grid;
                }
                textarea {
                    outline: none;
                    border: none;
                    font-size: 14px;
                    text-align: center;
                    resize: none;
                    background-color: transparent;
                    height: 32px;
                }
                :host([placeholder]) textarea {
                    color: var(--light-gray-4);
                }
            `,
        ];
    }

    @property()
    constrain: ((text: string) => string) | undefined = undefined;

    setValue = (value: string) => {
        const { constrain } = this;
        this.value = constrain ? constrain(value) : value;
    };

    onInput(evt: InputEvent) {
        this.setValue((evt.target as any).value);
        this.dispatchEvent(
            new CustomEvent("custom-input", {
                detail: { value: this.value },
            })
        );
    }
    onChange(evt: InputEvent) {
        this.setValue((evt.target as any).value);
        this.dispatchEvent(
            new CustomEvent("custom-change", {
                detail: { value: this.value },
            })
        );
    }

    // Enter moves to the other side of the pair, and from there to the next pair
    onKeyDown(evt: KeyboardEvent) {
        // While composing, enter only confirms the text of the input method. Shift+enter adds a
        // line break.
        if (evt.key !== "Enter" || evt.shiftKey || evt.isComposing) return;

        evt.preventDefault();
        const column = this.parentElement;
        if (!column) return;

        const row = Array.from(column.children).indexOf(this);
        const next =
            column.getAttribute("side") === "left"
                ? column.nextElementSibling?.children[row]
                : column.previousElementSibling?.children[row + 1];
        if (next instanceof _) next.focusInput();
    }

    focusInput() {
        const input = this.shadowRoot!.querySelector("textarea")!;
        input.focus();
        input.scrollIntoView({ block: "nearest" });
    }

    @property({ hasChanged: () => true })
    value: string = "";

    @property({ type: Boolean, reflect: true })
    placeholder: boolean = false;

    @property({ type: Number })
    rows: number = 1;

    render() {
        const { value, rows } = this;

        return html`
            <textarea
                dir="auto"
                @input="${this.onInput}"
                @change="${this.onChange}"
                @keydown="${this.onKeyDown}"
                .value="${live(value)}"
                rows="${rows}"
            ></textarea>
        `;
    }
}
