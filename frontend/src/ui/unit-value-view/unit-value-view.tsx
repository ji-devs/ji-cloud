// The content of a course unit at its full size: an image, a sound, a page, a PDF or a YouTube video.
//
// Owns: components/src/unit/unit_value. Consumers: the course player's popup, the course editor.
// Cases: unit-value-view.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal, Show } from "solid-js";
import type { CourseUnitValue, JigId, YoutubeEmbed } from "../../contract/index";
import { webLink } from "../../lib/asset";
import { createAsyncLoader } from "../../lib/async-loader";
import { audioLibUrl, pdfLibUrl } from "../../lib/path";
import { emitted, routedMemo, routedOnSettled } from "../../lib/routed";
import { youtubeId } from "../../lib/youtube";
import { ImgJi } from "../img-ji/img-ji";
import { VideoYoutubePlayer } from "../video-youtube-player/video-youtube-player";
import styles from "./unit-value-view.module.css";

export interface UnitValueViewProps {
  value: CourseUnitValue | undefined;
  /** Default false. A linked JIG opens for a student. */
  isStudent?: boolean | undefined;
  /** What the caller's own stylesheet says about the class "unit-play", which this element has. */
  class?: string | undefined;
}

export function UnitValueView(props: UnitValueViewProps): JSX.Element {
  // A video link without an id crashes, and then nothing shows.
  const shown = routedMemo(() => {
    const value = props.value;
    return { value, videoId: value !== undefined && "video" in value ? youtubeId(value.video.url) : "" };
  });
  return (
    <div class={props.class} data-slot="unit-play">
      <div>
        <Show when={emitted(shown)} keyed>
          {({ value, videoId }) => (
            <Show when={value} keyed fallback={<div />}>
              {(unit) => <div class={styles["playerWindow"]}>{content(unit, videoId, props.isStudent ?? false)}</div>}
            </Show>
          )}
        </Show>
      </div>
    </div>
  );
}

function content(value: CourseUnitValue, videoId: string, isStudent: boolean): JSX.Element {
  if ("imageId" in value) return <ImgJi id={value.imageId} lib="user" borderRadius="16px" host={{ class: styles["image"] }} />;
  if ("audioId" in value) return <audio class={styles["audio"]} src={audioLibUrl("User", value.audioId)} controls />;
  if ("link" in value) return <LinkFrame link={value.link} isStudent={isStudent} />;
  if ("pdfId" in value) return <iframe class={styles["frame"]} src={pdfLibUrl("User", value.pdfId)} />;
  return <Video video={value.video} videoId={videoId} />;
}

function Video(props: { video: YoutubeEmbed; videoId: string }): JSX.Element {
  return (
    <div class={styles["videoWrapper"]}>
      <VideoYoutubePlayer videoId={props.videoId} start={props.video.start_at} end={props.video.end_at} host={{ class: styles["video"] }} />
    </div>
  );
}

/** A page in a frame. The link of a JIG opens first as it is, then at the signed address the API gives. */
function LinkFrame(props: { link: string; isStudent: boolean }): JSX.Element {
  const { link, isStudent } = props;
  const [src, setSrc] = createSignal(webLink(link));
  const loader = createAsyncLoader();
  routedOnSettled(() => {
    const jigId = jigPlayId(link);
    if (jigId !== undefined) {
      loader.load(async (run, client) => {
        const answer = await run(client.noAuth("jig.ShareUrl", { jig_id: jigId }, { direction: null, scoring: null }));
        if (answer.ok) setSrc(isStudent ? answer.value.studentShareUrl : answer.value.shareUrl);
      });
    }
    // The request belongs to the frame, so it stops with it.
    return () => loader.cancel();
  });
  return <iframe class={styles["frame"]} src={src()} />;
}

const UUID = /^(?:[0-9a-f]{32}|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i;

/** The JIG of a link to a JIG player, on any host. */
export function jigPlayId(link: string): JigId | undefined {
  if (!URL.canParse(link)) return undefined;
  const [, asset, play, jig, id] = new URL(link).pathname.split("/");
  if (asset !== "asset" || play !== "play" || jig !== "jig" || id === undefined || !UUID.test(id)) return undefined;
  return id.toLowerCase().replaceAll("-", "").replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}
