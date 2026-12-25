// The page of a course: what it is, its units and the full description of one of them
// (frontend/apps/crates/entry/asset/play/src/course/player_main/dom.rs).
//
// Consumers: course-player. Cases: course-player.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { CourseResponse, CourseUnit, CourseUnitId, ResourceTypeId } from "../../../../contract/index";
import { unwrapJi } from "../../../../lib/crash";
import { codeToDisplayName } from "../../../../lib/languages";
import { onCapture } from "../../../../lib/listen";
import { getResourceTypes } from "../../../../lib/metadata";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { emitted, routedMemo, routedOnSettled } from "../../../../lib/routed";
import { ButtonEmpty } from "../../../../ui/button-empty/button-empty";
import { FaButton } from "../../../../ui/fa-button/fa-button";
import { FaIcon } from "../../../../ui/fa-icon/fa-icon";
import { ModuleThumbnail } from "../../../../ui/module-thumbnail/module-thumbnail";
import { ShareAsset } from "../../../../ui/share-asset/share-asset";
import { UnitThumbnail } from "../../../../ui/unit-thumbnail/unit-thumbnail";
import { logWarn } from "../jig/log";
import { PlaylistItem } from "../playlist/playlist-item";
import { PlaylistMain } from "../playlist/playlist-main";
import { ResourceLink } from "../playlist/resource-link";
import { resourceTypeName } from "../playlist/state";
import styles from "./course-landing.module.css";
import { playFirstUnit, playUnit, type CoursePlayerState } from "./state";

const STR_UNITS = "Units";
const STR_SHARE_COURSE = "Share course";
const STR_READ_MORE = "Read more";
const STR_CLOSE = "Close";

export interface CourseLandingProps {
  /** Both are read once. */
  state: CoursePlayerState;
  course: CourseResponse;
}

/** Which unit's description is open. The two are separate: playing a unit hides the popup and keeps its unit. */
interface ReadMore {
  readonly isOpen: Mutable<boolean>;
  readonly unit: Mutable<CourseUnit | null>;
}

export function CourseLanding(props: CourseLandingProps): JSX.Element {
  const { state, course } = props;
  const { courseData: data } = course;
  const readMore: ReadMore = { isOpen: createMutable(false), unit: createMutable<CourseUnit | null>(null) };
  return (
    <PlaylistMain
      name={data.displayName}
      description={data.description}
      language={codeToDisplayName(data.language)}
      author={course.authorName ?? ""}
      itemsCount={data.units.length}
      itemType={STR_UNITS}
      hasAdditionalResources={data.additionalResources.length > 0}
      thumbnail={
        <ModuleThumbnail
          assetId={{ courseId: course.id }}
          module={data.cover}
          fallback="Asset"
          draftOrLive={state.options.draft_or_live === "Draft" ? "draft" : "live"}
          highRes
          host={{ "data-slot": "thumbnail" }}
        />
      }
      items={<For each={data.units}>{(unit, at) => <Unit state={state} unit={unit} at={at()} readMore={readMore} />}</For>}
      additionalResources={data.additionalResources.map((resource) => (
        <TypedResourceLink resource={resource} />
      ))}
      play={
        <div
          data-slot="play"
          ref={onCapture("click", () => {
            readMore.isOpen.set(false);
            playFirstUnit(state);
          })}
        >
          <FaButton icon="fa-solid fa-circle-play" host={{ class: styles["faButton"] }} />
        </div>
      }
      share={
        <ShareAsset
          asset={{ course }}
          anchor={
            <ButtonEmpty>
              <FaIcon icon="fa-light fa-share-nodes" />
              {STR_SHARE_COURSE}
            </ButtonEmpty>
          }
          host={{ "data-slot": "share" }}
        />
      }
    />
  );
}

function TypedResourceLink(props: { resource: CourseResponse["courseData"]["additionalResources"][number] }): JSX.Element {
  const typeId: ResourceTypeId = props.resource.resourceTypeId;
  const typeName = createMutable("");
  routedOnSettled(() => {
    void getResourceTypes().then((types) => typeName.set(resourceTypeName(types, typeId)));
  });
  return <ResourceLink resource={props.resource} typeName={typeName.signal()} />;
}

function Unit(props: { state: CoursePlayerState; unit: CourseUnit; at: number; readMore: ReadMore }): JSX.Element {
  const { state, unit, at, readMore } = props;
  const unitId: CourseUnitId = unit.id;
  const popup = routedMemo(() => {
    if (!readMore.isOpen.signal()) return undefined;
    const open = unwrapJi(readMore.unit.get());
    return open.id === unitId ? { open } : undefined;
  });
  return (
    <PlaylistItem
      name={unit.displayName}
      description={unit.description}
      hideDescription
      index={at + 1}
      done={state.playedUnits.signal().has(at)}
      playButton={
        <FaButton
          icon="fa-solid fa-play"
          host={{
            "data-slot": "play-button",
            class: styles["faButton"],
            style: { "place-content": "center" },
            ref: onCapture("click", () => {
              readMore.isOpen.set(false);
              playUnit(state, at);
            }),
          }}
        />
      }
      thumbnail={<UnitThumbnail value={unit} slot="thumbnail" />}
      readMore={
        <div
          data-slot="read-more"
          ref={onCapture("click", () => {
            readMore.unit.set(unit);
            readMore.isOpen.set(true);
          })}
        >
          {STR_READ_MORE}
        </div>
      }
      popupInfo={
        <Show when={emitted(popup)} keyed>
          {({ open }) => <UnitInfo unit={open} readMore={readMore} />}
        </Show>
      }
    />
  );
}

// Legacy behavior: the old element name was not defined, so this is an inline element that only the class styles
// (frontend/apps/crates/entry/asset/play/src/course/player_main/dom.rs:210-239, PB-Q-asset-play-30).
function UnitInfo(props: { unit: CourseUnit; readMore: ReadMore }): JSX.Element {
  const { unit, readMore } = props;
  logWarn(`poup: ${unit.displayName}`);
  const close = (): void => {
    readMore.isOpen.set(false);
    readMore.unit.set(null);
  };
  return (
    <span class={styles["popupInfo"]} data-slot="popup-info">
      <FaButton icon="fa-light fa-xmark" host={{ class: styles["faButton"], ref: onCapture("click", close) }} />
      <div class={styles["popupName"]}>{unit.displayName}</div>
      <div class={styles["popupDescription"]}>{unit.description}</div>
      <div class={styles["popupClose"]} ref={onCapture("click", close)}>
        {STR_CLOSE}
      </div>
    </span>
  );
}
