// A member's page: who they are, what they made and whom they know; the user's own page can be edited
// (frontend/apps/crates/entry/community/src/member_details/dom.rs).
//
// Consumers: router. Cases: member-details.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { Asset, AssetId, PublicUser, UserBadge, UserId, UserProfile } from "../../../contract/index";
import { defaultJigPlayerOptions, getLink } from "../../../lib/asset";
import { unwrapJi } from "../../../lib/crash";
import { codeToDisplayName } from "../../../lib/languages";
import { onCapture } from "../../../lib/listen";
import type { Mutable } from "../../../lib/mutable";
import { emitted, routedMemo } from "../../../lib/routed";
import { routeToString } from "../../../lib/routes";
import { getUser, getUserId } from "../../../lib/user";
import { assetId, firstResource } from "../../../ui/asset-card/asset-fields";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { FaButton } from "../../../ui/fa-button/fa-button";
import { FaIcon } from "../../../ui/fa-icon/fa-icon";
import { ImgUi } from "../../../ui/img-ui/img-ui";
import { ModalDialog } from "../../../ui/modal-dialog/modal-dialog";
import { PlayerPopup } from "../../../ui/player-popup/player-popup";
import { ProfileImage } from "../../../ui/profile-image/profile-image";
import { AssetTile } from "../cards/asset-tile";
import { CircleCard } from "../cards/circle-card";
import { MemberCard } from "../cards/member-card";
import { EditImage } from "../edit-image";
import scroller from "../scroller.module.css";
import { PerEmission } from "../per-emission";
import { loadData, saveProfileChanges, setFollowing } from "./actions";
import { EditAbout } from "./edit-about";
import { EditBio } from "./edit-bio";
import styles from "./member-details.module.css";
import { createMemberDetailsState, type ActivePopup, type Listing, type MemberDetailsState } from "./state";

const STR_FOLLOWING = "Following";
const STR_FOLLOW = "Follow";
const STR_CREATIONS = "Jigzi creations";
const STR_NETWORK = "Network";
const STR_ALL_CREATIONS = "All creations";
const STR_ABOUT = "About";
const STR_BIO = "Bio";
const STR_JIGS = "JIGs";
const STR_PLAYLISTS = "Playlists";
const STR_RESOURCES = "Resources";
const STR_COURSES = "Courses";
const STR_CIRCLES = "Circles";
const STR_FOLLOWERS = "Followers";

/** UserBadge::display_name (shared/rust/src/domain/user.rs:151-157). */
const STR_BADGES: Record<UserBadge, string> = { masterTeacher: "Master Teacher", jiTeam: "JI Team", noBadge: "" };

export interface MemberDetailsProps {
  /** Read once: the router makes a new page for another member. */
  memberId: UserId;
}

export function MemberDetails(props: MemberDetailsProps): JSX.Element {
  const state = createMemberDetailsState(props.memberId);
  loadData(state);
  const isCurrentUser = getUserId() === state.memberId;
  let creations: HTMLElement | undefined;
  let network: HTMLElement | undefined;
  return (
    <div data-component="MemberDetails" class={styles["host"]}>
      <Show when={state.member.signal()} keyed>
        {(member) => (
          <>
            <Header state={state} member={member} isCurrentUser={isCurrentUser} creations={() => creations} network={() => network} />
            <About state={state} member={member} isCurrentUser={isCurrentUser} />
          </>
        )}
      </Show>
      <section ref={creations} data-section="creations" class={[styles["section"], styles["creations"], scroller["scroller"]]}>
        <h3 class={styles["heading"]}>
          {STR_CREATIONS}
          <ButtonRect kind="text" color="blue" href={allCreationsUrl(state.memberId)}>
            {STR_ALL_CREATIONS}
          </ButtonRect>
        </h3>
        <Items listing={state.jigs.signal()} title={STR_JIGS} kind="jigs" view={(jig) => <Creation state={state} asset={{ jig }} />} />
        <Items listing={state.playlists.signal()} title={STR_PLAYLISTS} kind="playlists" view={(playlist) => <Creation state={state} asset={{ playlist }} />} />
        <Items listing={state.resources.signal()} title={STR_RESOURCES} kind="resources" view={(resource) => <Creation state={state} asset={{ resource }} />} />
        <Items listing={state.courses.signal()} title={STR_COURSES} kind="courses" view={(course) => <Creation state={state} asset={{ course }} />} />
      </section>
      <section ref={network} data-section="network" class={[styles["section"], styles["network"], scroller["scroller"]]}>
        <h3 class={styles["heading"]}>{networkTitle(state.member.signal())}</h3>
        <Items listing={state.circles.signal()} title={STR_CIRCLES} kind="circles" view={(circle) => <CircleCard circle={circle} />} />
        <Items listing={state.following.signal()} title={STR_FOLLOWING} kind="following" view={(member) => <MemberCard member={member} currentUserId={getUserId()} />} />
        <Items listing={state.followers.signal()} title={STR_FOLLOWERS} kind="followers" view={(member) => <MemberCard member={member} currentUserId={getUserId()} />} />
      </section>
      <PerEmission of={state.activePopup}>
        {(popup) => (
          <ModalDialog onCancel={() => state.activePopup.set(null)}>
            <EditProfile state={state} popup={popup} />
          </ModalDialog>
        )}
      </PerEmission>
      <PerEmission of={state.playAsset}>
        {(id) => <Player id={id} onClose={() => state.playAsset.set(null)} />}
      </PerEmission>
    </div>
  );
}

function networkTitle(member: PublicUser | null): string {
  return member === null ? "" : `${member.givenName} ${member.familyName}'s network`;
}

function allCreationsUrl(memberId: UserId): string {
  return routeToString({ Home: { Search: { q: "", language: null, is_rated: false, user_id: memberId, age_ranges: [], affiliations: [], categories: [] } } });
}

function scrollTo(element: HTMLElement | undefined): void {
  element?.scrollIntoView({ behavior: "smooth" });
}

interface HeaderProps {
  state: MemberDetailsState;
  member: PublicUser;
  isCurrentUser: boolean;
  creations: () => HTMLElement | undefined;
  network: () => HTMLElement | undefined;
}

// Legacy behavior: the texts "Image", "about" and "Bio" given to the edit buttons are not shown, as the button has only an
// icon (member_details/dom.rs:80-87, 174-180, 246-252, PB-Q-community-33).
function EditButton(props: { state: MemberDetailsState; popup: ActivePopup; class?: string | undefined }): JSX.Element {
  return <FaButton icon="fa-light fa-pen" host={{ class: props.class, ref: onCapture("click", () => props.state.activePopup.set(props.popup)) }} />;
}

function Header(props: HeaderProps): JSX.Element {
  const { member, state } = props;
  return (
    <div class={styles["header"]}>
      <ProfileImage imageId={member.profileImage ?? undefined} givenName={member.givenName} familyName={member.familyName} host={{ class: styles["profileImage"] }} />
      <Show when={props.isCurrentUser}>
        <EditButton state={state} popup="Image" class={styles["editImage"]} />
      </Show>
      <span class={styles["name"]}>{`${member.givenName} ${member.familyName}`}</span>
      <span class={styles["badge"]}>{member.badge === null ? "" : STR_BADGES[member.badge]}</span>
      <Show when={!props.isCurrentUser && state.isFollowing.signal() !== null}>
        <Show
          when={state.isFollowing.signal() === true}
          fallback={
            <ButtonRect kind="outline" color="blue" host={{ class: styles["followButton"], ref: onCapture("click", () => setFollowing(state, true)) }}>
              {STR_FOLLOW}
            </ButtonRect>
          }
        >
          <ButtonRect kind="outline" color="green" host={{ class: styles["followButton"], ref: onCapture("click", () => setFollowing(state, false)) }}>
            <FaIcon icon="fa-solid fa-check" />
            {STR_FOLLOWING}
          </ButtonRect>
        </Show>
      </Show>
      <hr class={styles["headerLine"]} />
      <div class={styles["anchors"]}>
        <ButtonRect kind="filled" color="blue" host={{ ref: onCapture("click", () => scrollTo(props.creations())) }}>
          {STR_CREATIONS}
        </ButtonRect>
        <ButtonRect kind="outline" color="grey" host={{ ref: onCapture("click", () => scrollTo(props.network())) }}>
          {STR_NETWORK}
        </ButtonRect>
      </div>
    </div>
  );
}

function AboutLine(props: { icon: string; text: string }): JSX.Element {
  return (
    <div class={styles["item"]}>
      <ImgUi path={`entry/community/member-details/${props.icon}.svg`} host={{ class: styles["itemIcon"] }} />
      <p class={styles["itemText"]}>{props.text}</p>
    </div>
  );
}

function About(props: { state: MemberDetailsState; member: PublicUser; isCurrentUser: boolean }): JSX.Element {
  const { member, state } = props;
  // Legacy behavior: an empty organization or persona is a line without text, while empty languages have none
  // (member_details/dom.rs:183-235, PB-Q-community-34).
  const languages = member.languagesSpoken ?? [];
  return (
    <section class={[styles["section"], styles["about"], scroller["scroller"]]}>
      <div class={styles["headerWithEdit"]}>
        <h3 class={styles["editTitle"]}>{STR_ABOUT}</h3>
        <Show when={props.isCurrentUser}>
          <EditButton state={state} popup="About" />
        </Show>
      </div>
      <div class={styles["iconLabel"]}>
        <Show when={member.countryLong !== undefined}>
          <AboutLine icon="location" text={member.countryLong ?? ""} />
        </Show>
        <Show when={member.organization !== undefined}>
          <AboutLine icon="organization" text={member.organization ?? ""} />
        </Show>
        <Show when={member.persona !== undefined}>
          <AboutLine icon="persona" text={member.persona?.join(", ") ?? ""} />
        </Show>
        <Show when={languages.length > 0}>
          <AboutLine icon="language" text={languages.map(codeToDisplayName).join(", ")} />
        </Show>
      </div>
      <Show when={member.bio !== undefined || props.isCurrentUser}>
        <hr class={styles["aboutLine"]} />
        <div class={styles["headerWithEdit"]}>
          <h3 class={styles["editTitle"]}>{STR_BIO}</h3>
          <Show when={props.isCurrentUser}>
            <EditButton state={state} popup="Bio" />
          </Show>
        </div>
      </Show>
      <Show when={member.bio !== undefined}>
        <p class={styles["aboutText"]} dir="auto">
          {member.bio}
        </p>
      </Show>
    </section>
  );
}

interface ItemsProps<T> {
  listing: Listing<T>;
  title: string;
  /** Names the list in the page. */
  kind: string;
  view: (item: T) => JSX.Element;
}

/** A row of cards; the progress bar until it has loaded, and nothing when there are none. */
function Items<T extends object>(props: ItemsProps<T>): JSX.Element {
  return (
    <Show when={props.listing} keyed fallback={<progress />}>
      {(listing) => (
        <Show when={listing.items.length > 0}>
          <div class={styles["itemsContainer"]} data-items={props.kind}>
            <h4 class={styles["itemsTitle"]}>
              {props.title}
              {` (${listing.count})`}
            </h4>
            <div class={[styles["items"], scroller["scroller"]]}>
              <For each={listing.items}>{(item) => props.view(item)}</For>
            </div>
          </div>
        </Show>
      )}
    </Show>
  );
}

function Creation(props: { state: MemberDetailsState; asset: Asset }): JSX.Element {
  const { asset, state } = props;
  const open = (): void => {
    if (!("resource" in asset)) {
      state.playAsset.set(assetId(asset));
      return;
    }
    // Legacy behavior: a resource without a file or link does nothing (member_details/dom.rs:430-439, PB-Q-community-43).
    const resource = firstResource(asset);
    if (resource !== undefined) window.open(getLink(resource));
  };
  return <AssetTile asset={asset} onClick={open} />;
}

/** new_default_player_options_with_jig_quota (components/src/player_popup/state.rs:99-124). */
function Player(props: { id: AssetId; onClose: () => void }): JSX.Element {
  const playerOptions = "jigId" in props.id ? { Jig: { ...defaultJigPlayerOptions(), quota: true } } : undefined;
  return <PlayerPopup assetId={props.id} playerOptions={playerOptions} onClose={props.onClose} />;
}

function EditProfile(props: { state: MemberDetailsState; popup: ActivePopup }): JSX.Element {
  const { popup, state } = props;
  // The profile as the popup opens.
  const user = routedMemo<UserProfile>(() => unwrapJi(getUser()));
  const save = (profile: UserProfile): void => saveProfileChanges(state, profile);
  const close = (): void => closePopup(state.activePopup);
  return (
    <Show when={emitted(user)} keyed>
      {(profile) => {
        if (popup === "About") return <EditAbout user={profile} isSaving={state.loader.isLoading()} onSave={save} onClose={close} />;
        if (popup === "Bio") return <EditBio user={profile} isSaving={state.loader.isLoading()} onSave={save} onClose={close} />;
        return <EditImage of="member" imageId={profile.profile_image} onSave={(imageId) => save({ ...profile, profile_image: imageId })} onClose={close} />;
      }}
    </Show>
  );
}

function closePopup(popup: Mutable<ActivePopup | null>): void {
  popup.set(null);
}
