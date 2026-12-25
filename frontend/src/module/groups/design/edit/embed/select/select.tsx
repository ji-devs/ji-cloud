// The embed picker: the list of hosts, or the link and options of the chosen one.
//
// Owns: components/src/module/_groups/design/edit/embed/select/dom.rs. Consumers: step 2 of module/kinds/{video,embed}.
// Cases: select.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import { onCapture } from "../../../../../../lib/listen";
import { createMutable } from "../../../../../../lib/mutable";
import { emitted, routedMemo } from "../../../../../../lib/routed";
import { ButtonRect } from "../../../../../../ui/button-rect/button-rect";
import { FaIcon } from "../../../../../../ui/fa-icon/fa-icon";
import { ImgUi } from "../../../../../../ui/img-ui/img-ui";
import { InputWrapper } from "../../../../../../ui/input-wrapper/input-wrapper";
import type { PartialEmbedHost } from "../../../../../systems/stickers/embed/types/types";
import { deleteEmbed, hostType, toggleHost } from "./actions";
import { LinkInput } from "./embeds/link-input";
import { YoutubeOptions } from "./embeds/youtube";
import styles from "./select.module.css";
import { HOST_DISPLAY_NAMES, HOST_IMAGE_NAMES, type EmbedHostType, type EmbedSelectState } from "./state";

const STR_SELECT_TITLE = "Click to embed:";
const STR_DELETE = "Delete";
const STR_BACK = "Back";
const IMAGES = "module/_common/edit/widgets/sidebar/embed";

export interface EmbedSelectProps<T> {
  /** Read once: a new state is a new picker. */
  readonly state: EmbedSelectState<T>;
}

type Shown = { readonly host: null } | { readonly host: PartialEmbedHost; readonly type: EmbedHostType };

export function EmbedSelect<T>(props: EmbedSelectProps<T>): JSX.Element {
  const state = untrack(() => props.state);
  const shown = routedMemo<Shown>(() => {
    const host = state.host.signal();
    return host === null ? { host } : { host, type: hostType(host) };
  });
  return (
    <div>
      <div class={styles["main"]}>
        <Show when={emitted(shown)} keyed>
          {(view) => (view.host === null ? <Options state={state} /> : <Host state={state} host={view.host} type={view.type} />)}
        </Show>
      </div>
    </div>
  );
}

/** gap!: a square, in both directions. */
function Gap(props: { readonly size: number }): JSX.Element {
  return <div style={{ height: `${props.size}px`, width: `${props.size}px` }} />;
}

/** render_options. */
function Options<T>(props: EmbedSelectProps<T>): JSX.Element {
  return (
    <div class={styles["selectWrapper"]}>
      <Gap size={12} />
      <h4 class={styles["title"]}>{STR_SELECT_TITLE}</h4>
      <Gap size={44} />
      <div class={styles["optionsWrapper"]}>
        <For each={props.state.typeList}>{(type) => <Option state={props.state} type={type} />}</For>
      </div>
    </div>
  );
}

function Option<T>(props: { readonly state: EmbedSelectState<T>; readonly type: EmbedHostType }): JSX.Element {
  const isSelected = routedMemo(() => {
    const host = props.state.host.signal();
    return host !== null && hostType(host) === props.type;
  });
  const image = (): string => HOST_IMAGE_NAMES[props.type];
  return (
    <label class={styles["option"]} data-testid="embedSelect.option" data-host={image()}>
      <ImgUi
        path={`${IMAGES}/square/${image()}.png`}
        host={{
          class: styles["optionImage"],
          get style() {
            return { outline: emitted(isSelected) === true ? "solid 3px var(--light-blue-5)" : "none" };
          },
          "data-testid": "embedSelect.optionImage",
        }}
      />
      <p class={styles["optionName"]}>{HOST_DISPLAY_NAMES[props.type]}</p>
      <input
        data-shadow
        form=""
        class={styles["radio"]}
        type="radio"
        name="radio"
        checked={emitted(isSelected) === true}
        ref={onCapture("click", () => toggleHost(props.state, props.type))}
        data-testid="embedSelect.radio"
      />
    </label>
  );
}

/**
 * render_host.
 * Legacy behavior: Back deletes the embed, as Delete does
 * (frontend/apps/crates/components/src/module/_groups/design/edit/embed/select/dom.rs:124-135, PB-Q-embed-03).
 */
function Host<T>(props: { readonly state: EmbedSelectState<T>; readonly host: PartialEmbedHost; readonly type: EmbedHostType }): JSX.Element {
  const { state, host, type } = untrack(() => ({ ...props }));
  const error = createMutable(false);
  const deleteOnClick = onCapture("click", () => deleteEmbed(state));
  return (
    <div class={styles["host"]}>
      <ButtonRect kind="text" color="blue" testId="embedSelect.back" host={{ ref: deleteOnClick }}>
        <FaIcon icon="fa-light fa-chevron-left" />
        {STR_BACK}
      </ButtonRect>
      <Gap size={44} />
      <ImgUi path={`${IMAGES}/rectangle/${HOST_IMAGE_NAMES[type]}.png`} host={{ class: styles["hostImage"], "data-testid": "embedSelect.image" }} />
      <Gap size={16} />
      <InputWrapper label={`Add a ${HOST_DISPLAY_NAMES[type]} link`} error={error.signal()} host={{ class: styles["inputWrapper"], "data-testid": "embedSelect.wrapper" }}>
        <LinkInput state={state} host={host} error={error} />
      </InputWrapper>
      <Gap size={24} />
      <ButtonRect kind="text" color="blue" testId="embedSelect.delete" host={{ ref: deleteOnClick }}>
        <FaIcon icon="fa-light fa-trash-can" />
        {STR_DELETE}
      </ButtonRect>
      {host.kind === "Youtube" ? <YoutubeOptions state={state} youtube={host.embed} /> : undefined}
    </div>
  );
}
