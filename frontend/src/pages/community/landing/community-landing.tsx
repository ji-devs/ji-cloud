// The community's first page: the ten top creators, a video, popular circles and courses
// (frontend/apps/crates/entry/community/src/landing/dom.rs).
//
// Consumers: router. Cases: community-landing.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { PublicUser, Route } from "../../../contract/index";
import { linkProps, onClickGoTo } from "../../../lib/routes";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { ImgUi } from "../../../ui/img-ui/img-ui";
import { PlayerPopup } from "../../../ui/player-popup/player-popup";
import { ProfileImage } from "../../../ui/profile-image/profile-image";
import { VideoYoutubePlayer } from "../../../ui/video-youtube-player/video-youtube-player";
import { AssetTile } from "../cards/asset-tile";
import { CircleCard } from "../cards/circle-card";
import scroller from "../scroller.module.css";
import { PerEmission } from "../per-emission";
import styles from "./community-landing.module.css";
import { createLandingState, loadData } from "./state";

const WELCOME_VIDEO_ID = "vslI-xddVh8";
const STR_TOP_CREATORS = "Jigzi’s top 10 creators";
const STR_NAME = "Name";
const STR_COUNTRY = "Country";
const STR_CREATIONS = "Creations";
const STR_POPULAR_CIRCLES = "Popular circles";
const STR_COURSES = "Courses";
const STR_SEE_ALL_MEMBERS = "See all members";
const STR_SEE_ALL_CIRCLES = "See all circles";
const STR_SEE_ALL_COURSES = "See all courses";

const ALL_MEMBERS: Route = { Community: { Members: "List" } };
const ALL_CIRCLES: Route = { Community: { Circles: "List" } };
const ALL_COURSES: Route = { Community: "Courses" };

function SectionTitle(props: { icon: string; text: string }): JSX.Element {
  return (
    <h3 class={styles["title"]}>
      <ImgUi path={`entry/community/landing/${props.icon}.svg`} />
      {props.text}
    </h3>
  );
}

export function CommunityLanding(): JSX.Element {
  const state = createLandingState();
  loadData(state);
  return (
    <div data-component="CommunityLanding" class={styles["host"]}>
      <div class={styles["main"]}>
        <section class={[styles["section"], styles["topMembers"]]}>
          <div class={styles["header"]}>
            <SectionTitle icon="member" text={STR_TOP_CREATORS} />
          </div>
          <div class={styles["members"]}>
            <div class={styles["row"]}>
              <span class={styles["cellHeader"]} />
              <span class={styles["cellHeader"]} />
              <span class={[styles["cellHeader"], styles["name"]]}>{STR_NAME}</span>
              <span class={[styles["cellHeader"], styles["flag"]]}>{STR_COUNTRY}</span>
              <span class={[styles["cellHeader"], styles["creationCount"]]}>{STR_CREATIONS}</span>
            </div>
            <Show when={state.topMembers.signal()} keyed fallback={<progress class={styles["membersProgress"]} />}>
              {(members) => <For each={members}>{(member, at) => <MemberRow member={member} at={at()} />}</For>}
            </Show>
          </div>
          <ButtonRect color="blue" host={{ class: styles["seeAll"], ref: onClickGoTo(ALL_MEMBERS) }}>
            {STR_SEE_ALL_MEMBERS}
          </ButtonRect>
        </section>
        <VideoYoutubePlayer videoId={WELCOME_VIDEO_ID} autoplay muted loop host={{ class: styles["video"] }} />
        <section class={[styles["section"], styles["topCircles"]]}>
          <div class={styles["header"]}>
            <SectionTitle icon="circle" text={STR_POPULAR_CIRCLES} />
          </div>
          <div class={[styles["circles"], scroller["scroller"]]}>
            <Show when={state.topCircles.signal()} keyed fallback={<progress />}>
              {(circles) => <For each={circles}>{(circle) => <CircleCard circle={circle} />}</For>}
            </Show>
          </div>
          <ButtonRect color="blue" host={{ class: styles["seeAll"], ref: onClickGoTo(ALL_CIRCLES) }}>
            {STR_SEE_ALL_CIRCLES}
          </ButtonRect>
        </section>
      </div>
      <section class={[styles["section"], styles["topCourses"]]}>
        <div class={styles["header"]}>
          <SectionTitle icon="course" text={STR_COURSES} />
          <ButtonRect color="blue" kind="text" host={{ ref: onClickGoTo(ALL_COURSES) }}>
            {STR_SEE_ALL_COURSES}
          </ButtonRect>
        </div>
        <div class={[styles["courses"], scroller["scroller"]]}>
          <Show when={state.topCourses.signal()} keyed fallback={<progress />}>
            {(courses) => <For each={courses}>{(course) => <AssetTile asset={{ course }} onClick={() => state.playCourse.set(course.id)} />}</For>}
          </Show>
        </div>
      </section>
      <PerEmission of={state.playCourse}>
        {(courseId) => <PlayerPopup assetId={{ courseId }} onClose={() => state.playCourse.set(null)} />}
      </PerEmission>
    </div>
  );
}

function MemberRow(props: { member: PublicUser; at: number }): JSX.Element {
  const { member } = props;
  // Legacy behavior: two flags are in the page, and the width of the window hides one (landing/dom.rs:236-241,
  // PB-Q-community-09).
  const Flag = (): JSX.Element => (
    <Show when={member.countryShort !== undefined}>
      <ImgUi path={`flags/${member.countryShort}.webp`} host={{ class: styles["flagImage"] }} />
    </Show>
  );
  return (
    <a class={[styles["row"], { [styles["even"] ?? ""]: props.at % 2 === 0 }]} {...linkProps({ Community: { Members: { Member: member.id } } })}>
      <span class={[styles["cell"], styles["index"]]}>{props.at + 1}</span>
      <span class={[styles["cell"], styles["image"]]}>
        <ProfileImage imageId={member.profileImage ?? undefined} givenName={member.givenName} familyName={member.familyName} host={{ class: styles["profileImage"] }} />
      </span>
      <span class={[styles["cell"], styles["name"]]}>
        <span class={[styles["nameText"], { [styles["alone"] ?? ""]: member.countryShort === undefined }]}>{`${member.givenName} ${member.familyName}`}</span>
        <Flag />
      </span>
      <span class={[styles["cell"], styles["flag"]]}>
        <Flag />
      </span>
      <span class={[styles["cell"], styles["creationCount"]]}>{member.totalAssetCount}</span>
    </a>
  );
}
