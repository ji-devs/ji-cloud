// The card of one member, a link to their page (frontend/apps/crates/entry/community/src/member_card).
//
// Consumers: the members list, search, member and circle pages. Cases: cards.test.tsx.
import type { JSX } from "@solidjs/web";
import { children, Show } from "solid-js";
import type { PublicUser, Route, UserBadge, UserId } from "../../../contract/index";
import { api } from "../../../lib/api";
import { codeToDisplayName } from "../../../lib/languages";
import { createMutable } from "../../../lib/mutable";
import { goTo, routeToString } from "../../../lib/routes";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { FaIcon } from "../../../ui/fa-icon/fa-icon";
import { ImgUi } from "../../../ui/img-ui/img-ui";
import { ProfileImage, type ProfileImageProps } from "../../../ui/profile-image/profile-image";
import { sayFailed } from "../request-failed";
import styles from "./member-card.module.css";

const STR_ADMIN = "Admin";
const STR_CREATIONS = "Creations";
const STR_LANGUAGES = "Languages";
const STR_FOLLOWING = "Following";
const STR_FOLLOW = "Follow";

export interface MemberCardProps {
  /** Read once: a card shows one member for its lifetime. */
  member: PublicUser;
  /** The person who looks. */
  currentUserId: UserId | null;
  menu?: JSX.Element;
  adminTag?: boolean | undefined;
}

/** UserBadge::as_str (shared/rust/src/domain/user.rs:142-148); no badge has no picture. */
export function badgeImage(badge: UserBadge | null): ProfileImageProps["badge"] {
  if (badge === "masterTeacher") return "master-teacher";
  return badge === "jiTeam" ? "ji-team" : undefined;
}

/** Whether it worked. The label changes before the answer, and back after an error. */
async function sendFollow(memberId: UserId, follow: boolean): Promise<boolean> {
  const { ok } = await api.withAuth(follow ? "user.public_user.Follow" : "user.public_user.Unfollow", { user_id: memberId });
  if (!ok) sayFailed();
  return ok;
}

/** A click on a control in the card's link does only what the control does. */
function keepFromLink(event: Event): void {
  event.preventDefault();
  event.stopPropagation();
}

export function MemberCard(props: MemberCardProps): JSX.Element {
  const { member } = props;
  // Read once: each read of the prop makes the menu.
  const menu = children(() => props.menu);
  const following = createMutable(member.following);
  const route: Route = { Community: { Members: { Member: member.id } } };
  const name = `${member.givenName} ${member.familyName}`;
  const languages = member.languagesSpoken?.map(codeToDisplayName).join(", ");
  const setFollowing = (event: Event, follow: boolean): void => {
    keepFromLink(event);
    following.set(follow);
    void sendFollow(member.id, follow).then((isDone) => {
      if (!isDone) following.set(!follow);
    });
  };
  return (
    <div data-component="MemberCard">
      <a
        class={styles["link"]}
        href={routeToString(route)}
        onClick={(event) => {
          event.preventDefault();
          goTo(route);
        }}
      >
        <Show when={menu()}>
          <div class={styles["menu"]} onClick={keepFromLink}>
            {menu()}
          </div>
        </Show>
        <Show when={props.adminTag === true}>
          <div class={styles["adminIndicator"]}>
            <ImgUi path="entry/community/circle-admin-icon.svg" />
            {STR_ADMIN}
          </div>
        </Show>
        <div class={styles["main"]}>
          <div class={styles["topSection"]}>
            <ProfileImage
              imageId={member.profileImage ?? undefined}
              givenName={member.givenName}
              familyName={member.familyName}
              badge={badgeImage(member.badge)}
              host={{ class: styles["profileImage"] }}
            />
            <div class={styles["name"]}>
              <p class={styles["nameText"]} title={name}>
                {name}
              </p>
            </div>
            <div class={styles["country"]} title={member.countryLong}>
              <Show when={member.countryShort !== undefined}>
                <span>{member.countryShort}</span>
                <ImgUi path={`flags/${member.countryShort}.webp`} host={{ class: styles["flag"] }} />
              </Show>
            </div>
          </div>
          <hr class={styles["line"]} />
          <div class={styles["keyValues"]}>
            <span class={styles["key"]}>{STR_CREATIONS}</span>
            {/* Legacy behavior: none is an empty text here and "0" on the landing page (member_card/dom.rs:126-129,
                PB-Q-community-08). */}
            <span class={styles["value"]}>{member.totalAssetCount === 0 ? "" : String(member.totalAssetCount)}</span>
            <span class={styles["key"]}>{STR_LANGUAGES}</span>
            <span class={styles["value"]} title={languages}>
              {languages}
            </span>
          </div>
          <Show when={props.currentUserId !== member.id}>
            <Show
              when={following.signal()}
              fallback={
                <ButtonRect kind="outline" color="grey" host={{ class: styles["follow"], onClick: (event) => setFollowing(event, true) }}>
                  {STR_FOLLOW}
                </ButtonRect>
              }
            >
              <ButtonRect kind="outline" color="green" host={{ class: styles["follow"], onClick: (event) => setFollowing(event, false) }}>
                <FaIcon icon="fa-regular fa-check" />
                {STR_FOLLOWING}
              </ButtonRect>
            </Show>
          </Show>
        </div>
      </a>
    </div>
  );
}
