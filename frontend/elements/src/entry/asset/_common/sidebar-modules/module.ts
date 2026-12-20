import { LitElement, html, css, customElement, property } from "lit-element";
import { classMap } from "lit-html/directives/class-map";
import { nothing } from "lit-html";
import "@elements/core/images/ui";
import "@elements/core/buttons/icon";
import "@elements/core/buttons/rectangle";
import {
    ModuleKind,
    STR_MODULE_DISPLAY_NAME,
    AssetType,
    moduleIconFallback,
} from "@elements/module/_common/types";
import { collapseStyles } from "./collapse-styles";

@customElement("jig-sidebar-module")
export class _ extends LitElement {
    static get styles() {
        return [
            collapseStyles,
            css`
                section.dragging {
                    transform: rotate(-5deg);
                }

                .dragging .menu,
                .dragging .decorations,
                .add-container.dragging {
                    display: none;
                }

                .drag-overlay,
                section {
                    height: 128px;
                    padding: 14px 0;
                    transition-property: height, width;
                    transition-duration: var(--collapsing-phase-duration);
                    transition-timing-function: linear;
                }
                .drag-overlay {
                    position: absolute;
                    top: 0;
                    left: 0;
                    z-index: 1;
                    cursor: grabbing;
                }
                section {
                    display: flex;
                    /* cursor: grab; dragging is disabled for now */
                    cursor: pointer;
                    box-sizing: border-box;
                    border: solid 1px transparent;
                    border-left: solid 4px transparent;
                    border-bottom: solid 2px transparent;
                }
                :host([collapsed]) section {
                    cursor: pointer;
                }

                :host([selected]) section {
                    border-color: #e7f0fd;
                    background-color: #f8f9fd;
                    border-left-color: var(--main-blue);
                }

                :host([collapsed]) section {
                    height: 106px;
                    width: 58px;
                    transition-delay: var(--fading-phase-duration);
                    border-bottom-color: #e7f0fd;
                }
                .grid-container {
                    display: grid;
                    grid-template-columns: 98px auto auto;
                }

                .left {
                    padding-left: 16px;
                    display: flex;
                    flex-direction: column;
                    text-align: center;
                    width: 0;
                    transition-property: padding-left, width;
                    transition-duration: var(--collapsing-phase-duration);
                    transition-timing-function: linear;
                }
                :host([collapsed]) .left {
                    width: 50px;
                    padding-left: 0;
                    transition-delay: var(--fading-phase-duration);
                }

                .decorations {
                    pointer-events: none;
                }

                .right {
                    margin-left: 5px;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    z-index: 1;
                }

                .reorder {
                    line-height: 0;
                }

                .reorder ::slotted([slot="reorder"]) {
                    margin-block: 4px;
                }

                :host([collapsed]) .reorder {
                    display: none;
                }

                .title-container .title {
                    grid-row: 1;
                    font-size: 14px;
                    font-weight: bold;
                    line-height: 1.5;
                    color: var(--main-blue);
                    grid-template-rows: 30px 75px
                }

                .title-container {
                    display: grid;
                    text-align: left;
                    transition-timing-function: linear;
                    text-overflow: ellipsis;
                    grid-template-rows: auto 75px; 
                }

                .title-container .subtitle {
                    grid-row: 2;
                    font-size: 14px;
                    font-weight: 500;
                    text-align: justify;
                    max-width: 10ch; 
                    line-height: 1.3;
                    color: #4a4a4a;
                    transition-property: font-size, opacity;
                    transition-duration: var(--collapsing-phase-duration),
                        var(--fading-phase-duration);
                    transition-delay: 0s, var(--collapsing-phase-duration);
                }

                :host([collapsed]) .subtitle {
                    font-size: 0px;
                    opacity: 0;
                    transition-delay: var(--collapsing-phase-duration), 0s;
                }
                .icon {
                    margin-top: 6px;
                }
                .icon img-ui {
                    width: 28px;
                }
                .window {
                    position: relative;
                    z-index: 1;
                    width: 170px;
                    overflow: hidden;
                }
                .window ::slotted([slot="window"]) {
                    height: 96px;
                    border-radius: 16px;
                }
                .decorations {
                    position: relative;
                    top: 0;
                    left: 0;
                    scale: 75%;
                    translate: -18px;
                }

                .add-container {
                    position: relative;
                    top: 0px;
                    left: 0px;
                    z-index: 1;
                }
                .add {
                    position: absolute;
                    top: -15px;
                    left: calc(324px - (30px + 17px));
                }
                .arm-left,
                .arm-right,
                .neck,
                .head,
                .torso-columns,
                .torso-gears,
                .torso-spring,
                .feet-spring,
                .feet-rollers {
                    position: absolute;
                    top: 0;
                    left: 0;
                }

                .arm-left {
                    transform: translate(-35px, -10px);
                }
                .arm-right {
                    transform: translate(190px, -110px);
                }
                .neck {
                    transform: translate(92px, -60px);
                }
                .head {
                    transform: translate(40px, -200px);
                }
                .torso-columns {
                    transform: translate(61px, 110px);
                }
                .torso-gears {
                    transform: translate(60px, 120px);
                }
                .torso-spring {
                    transform: translate(86px, 110px);
                }
                .feet-spring {
                    transform: translate(92px, 90px);
                }
                .feet-rollers {
                    transform: translate(49px, 150px);
                }
                .feet-spring {
                    transform: translate(92px, 90px);
                }
                .feet-rollers {
                    transform: translate(49px, 150px);
                }
            `,
        ];
    }

    @property({ type: Boolean, reflect: true })
    selected: boolean = false;

    // Should be the raw index in the JIG's module list
    // Will be bumped by 1 for display purposes
    @property({ type: Number })
    index: number = 0;

    @property({ type: Boolean })
    isLastModule: boolean = false;

    @property()
    module: ModuleKind | "" = "";

    @property()
    unit_name: string = "";

    @property({ type: Boolean })
    dragging: boolean = false;

    @property({ type: Boolean, reflect: true })
    collapsed: boolean = false;

    @property()
    assetType: AssetType | "" = "";


    renderDecoration() {
        const getImage = (path: string, classes: string) =>
            html`<img-ui class="${classes}" path="entry/jig/jiggling/${path}"></img-ui>`;

        if (this.index === 0) {
            return html`
                ${getImage("arm-left.svg", "arm-left")}
                ${getImage("arm-right.svg", "arm-right")}
                ${getImage("neck-spring.svg", "neck")}
                ${getImage("yellow/face.png", "head")}
                ${getImage("torso-columns.svg", "torso-columns")}
            `;
        } else if (this.isLastModule) {
            return html`
                ${getImage("feet-spring.svg", "feet-spring")}
                ${getImage("yellow/feet-rollers.svg", "feet-rollers")}
            `;
        } else {
            switch (this.index % 3) {
                case 0:
                    return getImage("torso-columns.svg", "torso-columns");
                case 1:
                    return getImage("torso-spring.svg", "torso-spring");
                case 2:
                    return getImage("torso-gears.svg", "torso-gears");
                default:
                    return nothing;
            }
        }
    }

    renderModuleImg() {
        const { collapsed, module } = this;

        if (!collapsed && module === "") return nothing;

        const iconPath = `entry/jig/modules/small/${module || "empty"}.svg`;
        return html`
            <div class="icon">
                ${html`<img-ui
                    path="${iconPath}"
                    .fallbackPath=${moduleIconFallback(iconPath)}
                ></img-ui>`}
            </div>
        `;
    }

    render() {
        const { index, dragging, module, unit_name } = this;

        const sectionClasses = classMap({ dragging });
        const addContainerClasses = classMap({
            ["add-container"]: true,
            dragging,
        });

        const title = (index + 1).toString().padStart(2, "0");

        // const subtitle = module === "" ? "" : STR_MODULE_DISPLAY_NAME[module];

        let subtitle = "";

        if (unit_name) {
            subtitle = unit_name;
        } else if (module !== "") {
            subtitle = STR_MODULE_DISPLAY_NAME[module];
        }

        return html`
            <section class="${sectionClasses}">
                <div class="grid-container">
                    <div class="left">
                        <div class="title-container">
                            <div class="title">
                                ${title}
                            </div>
                                ${subtitle === ""
                                    ? nothing
                                    : html`<div class="subtitle">${subtitle}</div>`  
                                }
                                ${this.renderModuleImg()}
                        </div>
                    </div>
                    <div class="middle open-only">
                        <div class="decorations">
                            ${this.assetType === "course" ? nothing : this.renderDecoration()}
                        </div>
                        <div class="window">
                            <slot name="window"></slot>
                        </div>
                    </div>
                    <div class="right open-only">
                        <div class="reorder">
                            <slot name="reorder"></slot>
                        </div>
                        <div class="menu">
                            <slot name="menu"></slot>
                        </div>
                    </div>
                    ${dragging
                        ? html`<div class="drag-overlay"></div>`
                        : nothing}
                </div>
            </section>
            <div class="${addContainerClasses} open-only">
                <div class="add">
                    <slot name="add"></slot>
                </div>
            </div>
        `;
    }
}
