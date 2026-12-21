import { LitElement, html, css, customElement, property } from "lit-element";
import "@elements/core/images/ui";

const STR_ACTION_HEADER = "What do you want to do next?";
const STR_HEADER_1 = "Your ";
const STR_HEADER_2 = " is live!";
const STR_ASSESS_REVIEW_LINE =
    "It's saved in My JIGs with all your other JIGs. You can edit it, or the question bank, any time.";

@customElement("post-publish")
export class _ extends LitElement {
    static get styles() {
        return [
            css`
                :host {
                    display: grid;
                    place-content: center;
                    padding: 0 80px;
                    height: 100dvh;
                    grid-template-columns: 1fr;
                    overflow: auto;
                }
                main {
                    height: 800px;
                    display: grid;
                    grid-template-rows: 440px 360px;
                    box-shadow: 0 3px 6px 0 rgba(0, 0, 0, 0.16);
                    border-radius: 32px;
                    overflow: hidden;
                }
                .top-section {
                    background-color: #fff;
                    display: grid;
                    grid-template-rows: auto min-content;
                    justify-content: center;
                    padding: 60px 0;
                    justify-items: center;
                }
                .message {
                    text-align: center;
                    line-height: 1.18;
                    font-size: 22px;
                    font-weight: 500;
                    color: #fd7076;
                    margin: 0;
                }
                /* Assess & Review JIGs: the JIG card beside the splash, and a line under the heading */
                :host([assessReview]) main {
                    height: auto;
                    grid-template-rows: auto 360px;
                }
                :host([assessReview]) .top-section {
                    grid-template-rows: auto min-content min-content;
                    padding: 48px 80px;
                }
                .splash-row {
                    display: flex;
                    align-items: center;
                    column-gap: 48px;
                }
                .sub-message {
                    text-align: center;
                    font-size: 16px;
                    font-weight: 500;
                    color: #4a4a4a;
                    max-width: 560px;
                    margin: 12px 0 0;
                }
                .bottom-section {
                    background-color: var(--light-orange-1);
                    display: grid;
                    column-gap: 48px;
                    justify-content: center;
                    align-items: center;
                    padding: 46px 0;
                }
                .action-header {
                    color: #fd7076;
                    font-size: 32px;
                    text-align: center;
                    margin: 0;
                    margin-bottom: 24px;
                    font-weight: 900;
                }
                .actions {
                    display: flex;
                    grid-gap: 60px;
                    justify-content: center;
                }
            `,
        ];
    }

    @property()
    assetName: string = "";

    /** Assess & Review JIGs: shows the "card" slot beside the splash and the line under the heading */
    @property({ type: Boolean, reflect: true })
    assessReview: boolean = false;

    render() {
        return html`
            <main>
                ${this.assessReview
                    ? html`
                          <div class="top-section">
                              <div class="splash-row">
                                  <img-ui
                                      path="module/_common/edit/post-preview/splash.png"
                                  ></img-ui>
                                  <slot name="card"></slot>
                              </div>
                              <div class="message">
                                  ${STR_HEADER_1}${this.assetName}${STR_HEADER_2}
                              </div>
                              <p class="sub-message">${STR_ASSESS_REVIEW_LINE}</p>
                          </div>
                      `
                    : html`
                          <div class="top-section">
                              <img-ui
                                  path="module/_common/edit/post-preview/splash.png"
                              ></img-ui>
                              <div class="message">
                                  ${STR_HEADER_1}${this.assetName}${STR_HEADER_2}
                              </div>
                          </div>
                      `}
                <div class="bottom-section">
                    <h3 class="action-header">${STR_ACTION_HEADER}</h3>

                    <div class="actions">
                        <slot name="actions"></slot>
                    </div>
                </div>
                <slot name="loader"></slot>
            </main>
        `;
    }
}
