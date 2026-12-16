import {
    LitElement,
    html,
    css,
    customElement,
    property,
    internalProperty,
    query,
} from "lit-element";

@customElement("page-header")
export class _ extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    position: relative;
                    display: grid;
                    grid-template-columns: repeat(5, auto);
                    justify-content: space-between;
                    align-items: center;
                    padding: 0 20px;
                    height: 68px;
                    background-color: #ffffff;
                }
                @media (min-width: 1920px) {
                    :host {
                        padding: 0 40px;
                        height: 88px;
                    }
                }
                .logo-anchor {
                    margin-top: 12px;
                    margin-right: 12rem;
                }
                .logo {
                    width: 85px;
                }
                @media (min-width: 1920px) {
                    .logo {
                        width: 115px;
                    }
                }
                nav {
                    display: flex;
                    height: 100%;
                    column-gap: 4px;
                }
                nav button {
                    display: none;
                }
                #links {
                    display: contents;
                }
                @media (min-width: 1920px) {
                    nav {
                        column-gap: 8px;
                    }
                }
                .donate {
                    display: grid;
                    place-content: center;
                }
                .end {
                    height: 100%;
                }
                .end .user {
                    display: flex;
                    column-gap: 16px;
                    height: 100%;
                    justify-content: end;
                }
                .end .user ::slotted([slot="user"]) {
                    white-space: nowrap;
                }
                .beta {
                    position: absolute;
                    background-color: var(--dark-blue-5);
                    color: #ffffff;
                    left: 0;
                    bottom: 0;
                    transform: translateY(100%);
                    border-radius: 0 0 12px 12px;
                    margin-left: 1em;
                }
                a {
                    color: inherit;
                }
                /* mobile */
                @media (max-width: 1024px) {
                    :host {
                        grid-template-columns: 1fr auto auto 1fr;
                        --header-padding: min(3vw, 20px);
                        padding: 0 var(--header-padding);
                        gap: clamp(4px, 1.5vw, 16px);
                    }
                    .logo-anchor {
                        order: -2;
                        min-width: 0;
                        margin: 0;
                    }
                    .logo {
                        display: block;
                        max-width: 100%;
                    }
                    .donate {
                        order: -1;
                    }
                    .end .user {
                        column-gap: 8px;
                        flex-wrap: wrap;
                        align-content: center;
                    }
                    .student-code {
                        position: absolute;
                        top: 100%;
                        right: var(--header-padding);
                    }
                    :host(:has([slot="admin"])) .student-code {
                        transform: translateX(-100%);
                    }
                    nav {
                        align-items: center;
                    }
                    nav button {
                        display: grid;
                        place-items: center;
                        width: 40px;
                        height: 40px;
                        padding: 0;
                        border: none;
                        background: transparent;
                        color: var(--dark-blue-8);
                        cursor: pointer;
                    }
                    nav button::before,
                    nav button::after,
                    nav button span {
                        content: "";
                        grid-area: 1 / 1;
                        width: 20px;
                        height: 2px;
                        border-radius: 1px;
                        background: currentColor;
                        transition: transform 220ms cubic-bezier(0.4, 0, 0.2, 1),
                            opacity 140ms ease;
                    }
                    nav button::before {
                        transform: translateY(-6px);
                    }
                    nav button::after {
                        transform: translateY(6px);
                    }
                    nav button[aria-expanded="true"]::before {
                        transform: rotate(45deg);
                    }
                    nav button[aria-expanded="true"]::after {
                        transform: rotate(-45deg);
                    }
                    nav button[aria-expanded="true"] span {
                        transform: scaleX(0);
                        opacity: 0;
                    }
                    #links {
                        display: none;
                        position: absolute;
                        top: 100%;
                        left: 50%;
                        transform: translateX(-50%);
                        z-index: 2;
                        width: max-content;
                        max-height: calc(100vh - 68px);
                        overflow: auto;
                        background: white;
                        border-radius: 0 0 12px 12px;
                        box-shadow: 0 3px 16px rgb(0 0 0 / 25%);
                        clip-path: inset(0 -32px -32px);
                    }
                    button[aria-expanded="true"] + #links {
                        display: grid;
                    }
                    .beta {
                        left: 50%;
                        transform: translate(-50%, 100%);
                        margin-left: 0;
                    }
                }
            `,
        ];
    }

    @property()
    href: string = "";

    @property()
    target: string = "";

    @property()
    icon: string = "";

    @property()
    private navOpen = false;

    @query("nav")
    private nav!: HTMLElement;

    private mobile = window.matchMedia("(max-width: 1024px)");
    private closeNav = () => (this.navOpen = false);

    connectedCallback() {
        super.connectedCallback();
        this.mobile.addEventListener("change", this.closeNav);
        window.addEventListener("pointerdown", this.closeOutside);
        window.addEventListener("focusin", this.closeOutside);
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        this.mobile.removeEventListener("change", this.closeNav);
        window.removeEventListener("pointerdown", this.closeOutside);
        window.removeEventListener("focusin", this.closeOutside);
    }

    private closeOutside = (event: Event) => {
        if (this.navOpen && !event.composedPath().includes(this.nav)) {
            this.closeNav();
        }
    };

    private onNavKeydown(event: KeyboardEvent) {
        if (this.navOpen && event.key === "Escape") {
            this.closeNav();
            this.nav.querySelector("button")!.focus();
        }
    }

    render() {
        return html`
            <a class="logo-anchor" href="/">
                <img-ui class="logo" path="core/page-header/logo.svg"></img-ui>
            </a>
            <nav @keydown=${this.onNavKeydown}>
                <button
                    type="button"
                    aria-label="Main navigation"
                    aria-controls="links"
                    aria-expanded=${this.navOpen}
                    @click=${() => (this.navOpen = !this.navOpen)}
                >
                    <span aria-hidden="true"></span>
                </button>
                <div id="links" @click=${this.closeNav}>
                    <slot name="links"></slot>
                </div>
            </nav>
            <div class="donate">
                <slot name="donate"></slot>
            </div>
            <div class="student-code">
                <slot name="student-code"></slot>
            </div>
            <div class="end">
                <div class="user">
                    <slot name="user"></slot>
                </div>
            </div>
            <span class="beta">
                <slot name="beta"></slot>
            </span>
        `;
    }
}
