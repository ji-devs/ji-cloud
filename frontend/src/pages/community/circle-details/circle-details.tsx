// A circle's page: its picture, name, description and members; the person who made it can edit it
// (frontend/apps/crates/entry/community/src/circle_details/dom.rs).
//
// Consumers: router. Cases: circle-details.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { Circle, CircleId, PublicUser, UserId } from "../../../contract/index";
import { unwrapJi } from "../../../lib/crash";
import { onCapture } from "../../../lib/listen";
import { emitted, routedMemo } from "../../../lib/routed";
import { getUserId } from "../../../lib/user";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { FaButton } from "../../../ui/fa-button/fa-button";
import { FaIcon } from "../../../ui/fa-icon/fa-icon";
import { ImgJi } from "../../../ui/img-ji/img-ji";
import { MenuKebab } from "../../../ui/menu-kebab/menu-kebab";
import { MenuLine } from "../../../ui/menu-line/menu-line";
import { ModalDialog } from "../../../ui/modal-dialog/modal-dialog";
import { copyWithToast } from "../../../ui/toasts/copy";
import { MemberCard } from "../cards/member-card";
import { EditImage } from "../edit-image";
import type { CommunityState } from "../state";
import { PerEmission } from "../per-emission";
import { deleteCircle, joinCircle, leaveCircle, loadData, removeMember, saveCircleChanges } from "./actions";
import { SeeMore } from "../see-more";
import styles from "./circle-details.module.css";
import { EditAbout } from "./edit-about";
import { EditName } from "./edit-name";
import { createCircleDetailsState, type ActivePopup, type CircleDetailsState } from "./state";

const STR_INVITE = "Copy link to invite";
const STR_COPIED = "Invite link copied!";
const STR_MEMBER = "Member";
const STR_DELETE_CIRCLE = "Delete circle";
const STR_JOIN = "Join";
const STR_ABOUT = "About";
const STR_MEMBERS = "Members";
const STR_EDIT_ABOUT = "Edit the description";
const STR_EDIT_IMAGE = "Change the picture";
const STR_EDIT_NAME = "Edit the name";

export interface CircleDetailsProps {
  community: CommunityState;
  /** Read once: the router makes a new page for another circle. */
  circleId: CircleId;
}

export function CircleDetails(props: CircleDetailsProps): JSX.Element {
  const state = createCircleDetailsState(props.community, props.circleId);
  loadData(state);
  return (
    <div data-component="CircleDetails" class={styles["host"]}>
      {/* All of it is made again when the circle changes. */}
      <Show when={state.circle.signal()} keyed>
        {(circle) => {
          const isAdmin = circle.createdBy === getUserId();
          return (
            <>
              <Header state={state} circle={circle} isAdmin={isAdmin} />
              <section class={[styles["section"], styles["about"]]}>
                <div class={styles["sectionHeader"]}>
                  <h3 class={styles["sectionTitle"]}>{STR_ABOUT}</h3>
                  <Show when={isAdmin}>
                    <EditButton state={state} popup="About" label={STR_EDIT_ABOUT} />
                  </Show>
                </div>
                <p class={styles["description"]} dir="auto">
                  {circle.description}
                </p>
              </section>
              <section class={[styles["section"], styles["members"]]}>
                <h3 class={[styles["sectionTitle"], styles["membersTitle"]]}>{STR_MEMBERS}</h3>
                <div class={styles["cards"]}>
                  <For each={state.members.shown.signal()?.items}>{(member) => <Member state={state} member={member} circle={circle} isAdmin={isAdmin} currentUserId={getUserId()} />}</For>
                </div>
                <SeeMore listing={state.members} class={styles["seeMore"]} />
              </section>
            </>
          );
        }}
      </Show>
      <PerEmission of={state.activePopup}>
        {(popup) => (
          <ModalDialog onCancel={() => state.activePopup.set(null)}>
            <EditCircle state={state} popup={popup} />
          </ModalDialog>
        )}
      </PerEmission>
    </div>
  );
}

function EditButton(props: { state: CircleDetailsState; popup: ActivePopup; label: string; class?: string | undefined }): JSX.Element {
  return <FaButton icon="fa-light fa-pen" label={props.label} host={{ class: props.class, dir: props.popup === "About" ? "auto" : undefined, ref: onCapture("click", () => props.state.activePopup.set(props.popup)) }} />;
}

function Header(props: { state: CircleDetailsState; circle: Circle; isAdmin: boolean }): JSX.Element {
  const { circle, state } = props;
  return (
    <div class={styles["header"]}>
      <ImgJi lib="user" id={circle.image} host={{ class: styles["image"] }} />
      <Show when={props.isAdmin}>
        <EditButton state={state} popup="Image" label={STR_EDIT_IMAGE} class={styles["editImage"]} />
      </Show>
      <div class={styles["name"]}>
        <h1 class={styles["title"]}>{circle.displayName}</h1>
        <Show when={props.isAdmin}>
          <EditButton state={state} popup="Name" label={STR_EDIT_NAME} />
        </Show>
      </div>
      <hr class={styles["line"]} />
      <div class={styles["actions"]}>
        <ButtonRect kind="text" color="blue" host={{ ref: onCapture("click", () => void copyWithToast(window.location.href, STR_COPIED)) }}>
          {STR_INVITE}
        </ButtonRect>
        <Show when={props.isAdmin} fallback={<Membership state={state} />}>
          <ButtonRect kind="outline" color="red" host={{ ref: onCapture("click", () => deleteCircle(state)) }}>
            {STR_DELETE_CIRCLE}
          </ButtonRect>
        </Show>
      </div>
    </div>
  );
}

function Membership(props: { state: CircleDetailsState }): JSX.Element {
  return (
    <Show when={props.state.joined.signal() !== null}>
      <Show
        when={props.state.joined.signal() === true}
        fallback={
          <ButtonRect kind="outline" color="blue" host={{ ref: onCapture("click", () => joinCircle(props.state)) }}>
            {STR_JOIN}
          </ButtonRect>
        }
      >
        <ButtonRect kind="outline" color="green" host={{ ref: onCapture("click", () => leaveCircle(props.state)) }}>
          <FaIcon icon="fa-solid fa-check" />
          {STR_MEMBER}
        </ButtonRect>
      </Show>
    </Show>
  );
}

function Member(props: { state: CircleDetailsState; member: PublicUser; circle: Circle; isAdmin: boolean; currentUserId: UserId | null }): JSX.Element {
  const { member, state } = props;
  const madeCircle = props.circle.createdBy === member.id;
  const remove = (): void => void removeMember(state, member);
  return (
    <MemberCard
      member={member}
      currentUserId={props.currentUserId}
      adminTag={madeCircle}
      menu={
        props.isAdmin && !madeCircle ? (
          <MenuKebab>
            <MenuLine icon="delete" host={{ ref: onCapture("click", remove) }} />
          </MenuKebab>
        ) : undefined
      }
    />
  );
}

function EditCircle(props: { state: CircleDetailsState; popup: ActivePopup }): JSX.Element {
  const { popup, state } = props;
  // The circle as the popup opens: a member removed meanwhile does not make the popup again.
  const opened = routedMemo(() => unwrapJi(state.circle.get()));
  const save = (circle: Circle): void => saveCircleChanges(state, circle);
  const close = (): void => state.activePopup.set(null);
  return (
    <Show when={emitted(opened)} keyed>
      {(circle) => {
        if (popup === "About") return <EditAbout circle={circle} isSaving={state.loader.isLoading()} onSave={save} onClose={close} />;
        if (popup === "Name") return <EditName circle={circle} isSaving={state.loader.isLoading()} onSave={save} onClose={close} />;
        return (
          <EditImage
            of="circle"
            imageId={circle.image}
            // A circle's picture is never null here: the popup cannot save without one.
            onSave={(image) => save({ ...circle, image: unwrapJi(image) })}
            onClose={close}
          />
        );
      }}
    </Show>
  );
}
