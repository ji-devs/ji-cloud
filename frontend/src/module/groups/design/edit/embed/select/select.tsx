// The embed picker: the list of hosts, or the link and options of the chosen one.
//
// Owns: components/src/module/_groups/design/edit/embed/select/dom.rs. Consumers: step 2 of module/kinds/{video,embed}.
// Cases: select.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import { onCapture } from "../../../../../../lib/listen";
import { createMutable } from "../../../../../../lib/mutable";
import { emitted, routedEffect, routedMemo } from "../../../../../../lib/routed";
import { ButtonRect } from "../../../../../../ui/button-rect/button-rect";
import { FaIcon } from "../../../../../../ui/fa-icon/fa-icon";
import { ImgUi } from "../../../../../../ui/img-ui/img-ui";
import { InputWrapper } from "../../../../../../ui/input-wrapper/input-wrapper";
import type { PartialEmbedHost } from "../../../../../systems/stickers/embed/types/types";
import { chooseHost, deleteEmbed, followEmbed, goBack } from "./actions";
import { LinkInput } from "./embeds/link-input";
import { YoutubeOptions } from "./embeds/youtube";
import styles from "./select.module.css";
import { HOST_DISPLAY_NAMES, HOST_IMAGE_NAMES, hostType, type EmbedHostType, type EmbedSelectState } from "./state";

const STR_SELECT_TITLE = "Click to embed:";
const STR_DELETE = "Delete";
const STR_BACK = "Back";
/** What to do about a link that cannot be shown. */
const STR_BAD_LINK = "We can’t use this link. Please check that you copied all of it.";
const STR_PUBLISH = "Please use the link from File > Share > Publish to web.";
const STR_BAD_LINKS: Partial<Record<EmbedHostType, string>> = {
  GoogleDoc: STR_PUBLISH,
  GoogleSheet: STR_PUBLISH,
  GoogleSlide: STR_PUBLISH,
  GoogleForm: "Please use the link from the form’s Send button.",
  Thinglink: "Please use a link that starts with https://www.thinglink.com/scene/ or /card/.",
};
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
    const type = host === null ? undefined : hostType(host);
    return host === null || type === undefined ? { host: null } : { host, type };
  });
  routedEffect(
    () => state.embed.signal(),
    (embed, previous) => followEmbed(state, embed, previous ?? null),
  );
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
  const isSelected = routedMemo(() => props.state.embed.signal()?.host.signal().kind === props.type);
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
        ref={onCapture("click", () => chooseHost(props.state, props.type))}
        data-testid="embedSelect.radio"
      />
    </label>
  );
}

/** render_host. */
function Host<T>(props: { readonly state: EmbedSelectState<T>; readonly host: PartialEmbedHost; readonly type: EmbedHostType }): JSX.Element {
  const { state, host, type } = untrack(() => ({ ...props }));
  const error = createMutable(false);
  const hint = (): string => (error.signal() ? (STR_BAD_LINKS[type] ?? STR_BAD_LINK) : "");
  return (
    <div class={styles["host"]}>
      <ButtonRect kind="text" color="blue" testId="embedSelect.back" host={{ ref: onCapture("click", () => goBack(state)) }}>
        <FaIcon icon="fa-light fa-chevron-left" />
        {STR_BACK}
      </ButtonRect>
      <Gap size={44} />
      <ImgUi path={`${IMAGES}/rectangle/${HOST_IMAGE_NAMES[type]}.png`} host={{ class: styles["hostImage"], "data-testid": "embedSelect.image" }} />
      <Gap size={16} />
      <InputWrapper label={`Add a ${HOST_DISPLAY_NAMES[type]} link`} hint={hint()} error={error.signal()} host={{ class: styles["inputWrapper"], "data-testid": "embedSelect.wrapper" }}>
        <LinkInput state={state} host={host} error={error} />
      </InputWrapper>
      <Gap size={24} />
      <Show when={state.embed.signal() !== null}>
        <ButtonRect kind="text" color="blue" testId="embedSelect.delete" host={{ ref: onCapture("click", () => deleteEmbed(state)) }}>
          <FaIcon icon="fa-light fa-trash-can" />
          {STR_DELETE}
        </ButtonRect>
      </Show>
      {host.kind === "Youtube" ? <YoutubeOptions state={state} youtube={host.embed} /> : undefined}
    </div>
  );
}
