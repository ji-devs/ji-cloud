// Jigzi Studio: a card for each type of asset, to create one or to open its gallery
// (frontend/apps/crates/entry/asset/edit/src/studio/dom.rs and elements/src/entry/asset/studio.ts).
// Consumer: ../router.tsx. Cases: studio.test.tsx.
//
// Legacy behavior: a "Create a Course" button is made for a slot that the page does not have, so it never shows
// (entry/asset/edit/src/studio/dom.rs:127-136, PB-AUD-004, PB-Q-_shared-chrome-79). It is not built here.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { Route, UserProfile } from "../../../../contract/index";
import { createJig, createPlaylist, createResource } from "../../../../lib/asset";
import { withUser } from "../../../../lib/auth";
import { handleCrash } from "../../../../lib/crash";
import { onCapture } from "../../../../lib/listen";
import { mediaUi } from "../../../../lib/path";
import { canCreateJig, canCreatePlaylist, canCreateResource } from "../../../../lib/paywall";
import { goTo, goToUrl, routeToString } from "../../../../lib/routes";
import { aiCreatorAvailable, openAiCreator } from "../../../../ui/ai-creator/ai-creator";
import { ButtonRect } from "../../../../ui/button-rect/button-rect";
import { hostAttrs } from "../../../../ui/host";
import { ImgUi } from "../../../../ui/img-ui/img-ui";
import { PageHeader } from "../../../../ui/page-header/page-header";
import { dialogLimit } from "../../../../ui/paywall-dialog/paywall-dialog";
import { AiCreatorCard } from "./ai-creator-card";
import styles from "./studio.module.css";

const STR_TITLE = "Welcome to Jigzi Studio!";
const STR_SUBTITLE = "What do you want to create today?";
const STR_NEED_HELP = "Need help?";
const STR_VISIT_HELP = "Visit our help page";
const STR_HELP = "Help";

/** One card. `limit` is the text for a plan that allows no more of the type; the dialog shows its lines apart. */
interface Card {
  readonly image: string;
  readonly createLabel: string;
  readonly galleryLabel: string;
  readonly instruction: string;
  readonly gallery: Route;
  readonly limit: string;
  readonly count: (user: UserProfile) => number;
  readonly canCreate: (count: number) => boolean | Promise<boolean>;
  readonly create: (dialog: typeof dialogLimit) => void;
}

const CARDS = {
  jig: {
    image: "entry/jig/gallery/jig-icon.webp",
    createLabel: "Create a JIG",
    galleryLabel: "My JIGs",
    instruction: "Create a JIG to make a fun lesson to share with your students and track their progress.",
    gallery: { Asset: "JigGallery" },
    limit: `
                            Wanting to create more JIGs?
                            Upgrade to Pro to create UNLIMITED JIGs.
                        `,
    count: (user) => user.total_jig_count,
    canCreate: canCreateJig,
    create: createJig,
  },
  playlist: {
    image: "entry/jig/gallery/playlist-icon.webp",
    createLabel: "Create a Playlist",
    galleryLabel: "My Playlists",
    instruction: "Create a playlist by linking multiple JIGs to guide your students on a learning path.",
    gallery: { Asset: "PlaylistGallery" },
    limit: `
                            Wanting to create a playlist?
                            Upgrade now to create UNLIMITED playlists.
                        `,
    count: (user) => user.playlist_count,
    canCreate: canCreatePlaylist,
    create: createPlaylist,
  },
  resource: {
    image: "entry/jig/gallery/resource-icon.webp",
    createLabel: "Add a Resource",
    galleryLabel: "My Resources",
    instruction: "Upload your lesson plans, worksheets, activity ideas, etc. for other teachers to use.",
    gallery: { Asset: "ResourceGallery" },
    limit: `
                            Wanting to create more resources?
                            Upgrade now to create UNLIMITED resources.
                        `,
    count: (user) => user.resource_count,
    canCreate: canCreateResource,
    create: createResource,
  },
} as const satisfies Readonly<Record<string, Card>>;

export function Studio(): JSX.Element {
  const isAiAvailable = aiCreatorAvailable();
  const root = hostAttrs("AssetEditStudio", styles["host"], () => ({ "data-testid": "aiBoundary.studio", style: { "background-image": `url(${mediaUi("entry/jig/gallery/background.png")})` } }));
  return (
    <span {...root}>
      <PageHeader activePage="create" host={{ "data-slot": "header" }} />
      <main class={styles["main"]}>
        <div>
          <h1 class={styles["title"]}>{STR_TITLE}</h1>
          <h3 class={styles["subtitle"]}>{STR_SUBTITLE}</h3>
        </div>
        <div class={styles["galleryLinks"]}>
          <StudioCard card={CARDS.jig} />
          <StudioCard card={CARDS.playlist} />
          <StudioCard card={CARDS.resource} />
          <Show when={isAiAvailable.signal()}>
            <AiCreatorCard onOpen={openAiCreator} onGallery={() => goTo({ Asset: "AiGallery" })} />
          </Show>
        </div>
        <h3 class={styles["subtitle"]}>
          <strong>{STR_NEED_HELP}</strong> {STR_VISIT_HELP}{" "}
          <ButtonRect kind="outline" size="regular" color="white" href={routeToString({ Home: "Help" })} host={{ style: { "margin-left": "12rem" } }}>
            {STR_HELP}
          </ButtonRect>
        </h3>
      </main>
    </span>
  );
}

async function create(card: Card): Promise<void> {
  if (await card.canCreate(withUser(card.count) ?? 0)) card.create(dialogLimit);
  else dialogLimit(card.limit);
}

function StudioCard(props: { card: Card }): JSX.Element {
  const { card } = props;
  const openGallery = onCapture("click", (event) => {
    event.preventDefault();
    goToUrl(routeToString(card.gallery));
  }, { passive: false });
  return (
    <div class={styles["galleryLink"]}>
      <div class={styles["galleryCard"]}>
        <ImgUi path={card.image} host={{ class: styles["icon"] }} />
        <ButtonRect color="red" kind="filled" size="regular" host={{ ref: onCapture("click", () => void create(card).then(undefined, handleCrash)) }}>
          {card.createLabel}
        </ButtonRect>
        <ButtonRect color="blue" kind="text" size="regular" host={{ ref: openGallery }}>
          {card.galleryLabel}
        </ButtonRect>
        <p class={styles["instruction"]}>{card.instruction}</p>
      </div>
    </div>
  );
}
