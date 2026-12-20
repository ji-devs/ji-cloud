import { LitElement, html, css, customElement, property } from "lit-element";
import { mediaUi } from "@utils/path";
import { sameOrigin } from "@utils/image";

@customElement("img-ui")
export class _ extends LitElement {
    static get styles() {
        return [
            css`
                img {
                    display: inherit;
                    width: inherit;
                    height: inherit;
                    max-width: inherit;
                    max-height: inherit;
                    object-fit: inherit;
                    object-position: inherit;
                }
            `,
        ];
    }

    @property({ type: String })
    path: string = "";

    @property({ type: String })
    hoverPath: string | null = null;

    @property({ type: Boolean })
    draggable: boolean = true;

    /** Shown instead when `path` fails to load (e.g. an image not yet on the CDN) */
    @property({ type: String })
    fallbackPath: string | null = null;

    @property({ type: Boolean })
    private failed: boolean = false;

    updated(changed: Map<string, unknown>) {
        if (changed.has("path") && changed.get("path") !== undefined) {
            this.failed = false;
        }
    }

    onError() {
        // tells a parent the image is missing (choose-mode options show a fallback)
        this.dispatchEvent(new CustomEvent("image-error", { bubbles: false, composed: true }));
        if (this.fallbackPath && !this.failed) {
            this.failed = true;
        }
    }

    @property({ type: Boolean })
    private hover: boolean = false;

    connectedCallback() {
        super.connectedCallback();
        this.addEventListener("pointerenter", this.onMouseEnter);
        this.addEventListener("pointerleave", this.onMouseLeave);
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        this.removeEventListener("pointerenter", this.onMouseEnter);
        this.removeEventListener("pointerleave", this.onMouseLeave);
    }

    onMouseEnter() {
        this.hover = true;
    }

    onMouseLeave() {
        this.hover = false;
    }


    onLoad(evt: Event) {
        const img = evt.currentTarget as HTMLImageElement;
        const width = img.naturalWidth;
        const height = img.naturalHeight;

        this.dispatchEvent(
            new CustomEvent("image-load", {
                detail: { width, height },
                bubbles: true,
                composed: true,
            })
        );
    }

    render() {
        const { path, hoverPath, draggable } = this;

        const wanted = this.hover && hoverPath !== null ? hoverPath : path;
        const src = mediaUi(this.failed && this.fallbackPath ? this.fallbackPath : wanted);

        if (sameOrigin(src)) {
            return html`<img .draggable=${draggable} .src="${src}" @load="${this.onLoad}" @error="${this.onError}" ></img>`;
        } else {
            return html`<img .draggable=${draggable} .src="${src}" crossorigin="anonymous" @load="${this.onLoad}" @error="${this.onError}" ></img>`;
        }
    }
}
