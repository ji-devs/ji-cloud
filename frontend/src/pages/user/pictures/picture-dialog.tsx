// One of the user's pictures, with where it is used. It can be deleted when that is nowhere.
//
// Consumers: pictures. Cases: pictures.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { Route, UserImagePlace, UserImageUse, UserImageUsesResponse } from "../../../contract/index";
import { handleCrash } from "../../../lib/crash";
import { onCapture } from "../../../lib/listen";
import { moduleKindAsStr } from "../../../lib/module-kind";
import { routeToString } from "../../../lib/routes";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { confirm } from "../../../ui/confirm/confirm";
import { FaButton } from "../../../ui/fa-button/fa-button";
import { holdFocus } from "../../../ui/keyboard";
import { ImgJi } from "../../../ui/img-ji/img-ji";
import { ModalDialog } from "../../../ui/modal-dialog/modal-dialog";
import { moduleKindText, STR_MODULE_DISPLAY_NAME } from "../../../ui/module-kind/module-kind";
import { STR_NO_NAME, closePicture, deletePicture, loadUses } from "./actions";
import styles from "./picture-dialog.module.css";
import type { OpenPicture, PicturesState } from "./state";

const STR_CLOSE = "Close";
const STR_USED_IN = "Used in";
const STR_LOADING = "Looking where it’s used…";
const STR_FAILED = "We couldn’t find out where this picture is used.";
const STR_TRY_AGAIN = "Try again";
const STR_UNUSED = "This picture isn’t used anywhere.";
const STR_IN_USE = "To delete this picture, take it out of these places first.";
const STR_OTHERS = (count: number): string => `Also used in ${count === 1 ? "1 place" : `${count} places`} by other people`;
const STR_ONLY_OTHERS = (count: number): string => `Used in ${count === 1 ? "1 place" : `${count} places`} by other people`;
const STR_OTHERS_NOTE = "Someone copied something of yours with this picture in it. It can’t be deleted while they use it.";
const STR_PUBLISHED_ONLY = "In the published version. Publish your changes to update it.";
const STR_DELETE = "Delete";
const STR_DELETE_TITLE = "Delete this picture?";
const STR_DELETE_MESSAGE = "It isn’t used anywhere. You can’t get it back.";
const STR_NO_TITLE = "Untitled";
const STR_COVER = "Cover";
const STR_FILE = "File of the JIG";
const STR_COURSE = "Course";
const STR_PLAYLIST = "Playlist";
const STR_RESOURCE = "Resource";
const STR_CIRCLE = "Circle";
const STR_PROFILE = "Your profile";
const STR_SCHOOL = "Your school";

interface Place {
  /** Shown before the kind. A profile has none. */
  readonly name: string | undefined;
  readonly kind: string;
  readonly route: Route | undefined;
}

function placeOf(place: UserImagePlace, name: string): Place {
  if (place === "profile") return { name: undefined, kind: STR_PROFILE, route: { User: "Settings" } };
  if (place === "school") return { name, kind: STR_SCHOOL, route: undefined };
  if ("activity" in place) {
    const { jigId, moduleId, kind, index } = place.activity;
    const text = index === 0 ? STR_COVER : `${index + 1}. ${moduleKindText(STR_MODULE_DISPLAY_NAME, moduleKindAsStr(kind)) ?? ""}`;
    return { name, kind: text, route: { Asset: { Edit: { Jig: [jigId, { Module: moduleId }] } } } };
  }
  if ("jig" in place) return { name, kind: STR_FILE, route: { Asset: { Edit: { Jig: [place.jig, "Landing"] } } } };
  if ("course" in place) return { name, kind: STR_COURSE, route: { Asset: { Edit: { Course: [place.course, "Landing"] } } } };
  if ("playlist" in place) return { name, kind: STR_PLAYLIST, route: { Asset: { Edit: { Playlist: [place.playlist, "Landing"] } } } };
  if ("resource" in place) return { name, kind: STR_RESOURCE, route: { Asset: { Edit: { Resource: [place.resource, "Landing"] } } } };
  return { name, kind: STR_CIRCLE, route: { Community: { Circles: { Circle: place.circle } } } };
}

/** The published version of an activity has no editor of its own. */
function linkOf({ place, isPublishedOnly }: UserImageUse, route: Route | undefined): Route | undefined {
  return isPublishedOnly && typeof place === "object" && "activity" in place ? { Asset: { Edit: { Jig: [place.activity.jigId, "Landing"] } } } : route;
}

export function PictureDialog(props: { readonly state: PicturesState; readonly open: OpenPicture }): JSX.Element {
  const { state, open } = props;
  const { picture } = open;
  const name = picture.name === "" ? STR_NO_NAME : picture.name;
  const found = (): UserImageUsesResponse | undefined => {
    const uses = open.uses.signal();
    return uses === null || uses === "Failed" ? undefined : uses;
  };
  const isUnused = (): boolean => {
    const uses = found();
    return uses !== undefined && uses.uses.length === 0 && uses.usedByOthers === 0;
  };
  let box: HTMLDivElement | undefined;
  // The question lies over this dialog, and Escape is then for the question alone.
  let isAsking = false;
  holdFocus(() => box, () => !isAsking);
  const ask = async (): Promise<void> => {
    if (isAsking) return;
    isAsking = true;
    const isSure = await confirm({ title: STR_DELETE_TITLE, message: STR_DELETE_MESSAGE, confirmText: STR_DELETE });
    isAsking = false;
    if (isSure) deletePicture(state, open);
    else box?.focus();
  };
  return (
    <ModalDialog
      onCancel={() => {
        if (!isAsking) closePicture(state);
      }}
    >
      <div class={styles["host"]} data-component="PictureDialog" ref={box} tabindex={-1} aria-label={name}>
        <header class={styles["header"]}>
          <h2 class={styles["title"]}>
            <bdi>{name}</bdi>
          </h2>
          <FaButton icon="fa-light fa-xmark" label={STR_CLOSE} host={{ class: styles["close"], ref: onCapture("click", () => closePicture(state)) }} />
        </header>
        <ImgJi lib="user" id={picture.id} kind={picture.kind} host={{ class: styles["image"] }} />
        <div class={styles["uses"]} aria-live="polite">
          <Show when={open.uses.signal() === null}>
            <p class={styles["text"]}>{STR_LOADING}</p>
          </Show>
          <Show when={open.uses.signal() === "Failed"}>
            <p class={styles["text"]}>{STR_FAILED}</p>
            <ButtonRect kind="text" color="blue" host={{ ref: onCapture("click", () => loadUses(state, open)) }}>
              {STR_TRY_AGAIN}
            </ButtonRect>
          </Show>
          <Show when={isUnused()}>
            <p class={styles["text"]}>{STR_UNUSED}</p>
          </Show>
          <Show when={found()}>{(uses) => <Uses uses={uses()} />}</Show>
        </div>
        <Show when={found()}>
          <ButtonRect
            kind="outline"
            color="red"
            disabled={!isUnused() || open.isDeleting.signal()}
            testId="pictures.delete"
            host={{ class: styles["delete"], ref: onCapture("click", () => { if (isUnused()) void ask().then(undefined, handleCrash); }) }}
          >
            {STR_DELETE}
          </ButtonRect>
        </Show>
      </div>
    </ModalDialog>
  );
}

function Uses(props: { readonly uses: UserImageUsesResponse }): JSX.Element {
  return (
    <>
      <Show when={props.uses.uses.length > 0}>
        <h3 class={styles["heading"]}>{STR_USED_IN}</h3>
        <ul class={styles["list"]}>
          <For each={props.uses.uses}>{(use) => <Use use={use} />}</For>
        </ul>
      </Show>
      <Show when={props.uses.usedByOthers > 0}>
        <p class={styles["text"]}>{(props.uses.uses.length > 0 ? STR_OTHERS : STR_ONLY_OTHERS)(props.uses.usedByOthers)}</p>
        <p class={styles["note"]}>{STR_OTHERS_NOTE}</p>
      </Show>
      <Show when={props.uses.uses.length > 0 && props.uses.usedByOthers === 0}>
        <p class={styles["note"]}>{STR_IN_USE}</p>
      </Show>
    </>
  );
}

function Use(props: { readonly use: UserImageUse }): JSX.Element {
  const { use } = props;
  const { name, kind, route } = placeOf(use.place, use.name);
  const link = linkOf(use, route);
  const title = name === undefined ? kind : name.trim() === "" ? STR_NO_TITLE : name;
  return (
    <li class={styles["use"]}>
      <a class={styles["link"]} href={link === undefined ? undefined : routeToString(link)} target="_blank">
        <bdi>{title}</bdi>
      </a>
      <Show when={name !== undefined}>
        <span class={styles["kind"]}>{kind}</span>
      </Show>
      <Show when={use.isPublishedOnly}>
        <span class={styles["kind"]}>{STR_PUBLISHED_ONLY}</span>
      </Show>
    </li>
  );
}
