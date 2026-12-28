// The state and actions of the share popup.
//
// Owns: components/src/share_asset/{state,actions}.rs. Consumers: ui/share-asset. Cases: share-asset.test.tsx.
import type { Asset, JigResponse, TextDirection } from "../../contract/index";
import { getLink } from "../../lib/asset";
import { createAsyncLoader } from "../../lib/async-loader";
import { writeText } from "../../lib/clipboard";
import { panic, unwrapJi } from "../../lib/crash";
import { REMOTE_TARGET, pagesUrl, pagesUrlIframe } from "../../lib/env";
import { createMutable, type Mutable } from "../../lib/mutable";
import { canPlayAsset, canShareAsset } from "../../lib/paywall";
import { routeToString } from "../../lib/routes";
import { assetPremium, assetType, firstResource } from "../asset-card/asset-fields";
import { dialogLimit } from "../paywall-dialog/paywall-dialog";
import { toastOnErr } from "../toasts/toasts";

export const COPIED_TIMEOUT_MS = 3_000;

const STR_PREMIUM_LIMIT = `
                Wanting to share our premium content?
                Upgrade now for UNLIMITED sharing options.
            `;
const STR_SHARE_LIMIT = `
                Wanting to share our content?
                Upgrade now for UNLIMITED sharing options.
            `;

export type ActivePopup = "main" | "code" | "embed";

export type ShareState = ReturnType<typeof createShareState>;

/** The JIG inside the asset; undefined for the other types. */
export function assetJig(asset: Asset): JigResponse | undefined {
  return "jig" in asset ? asset.jig : undefined;
}

function initialUrls(asset: Asset): { shareUrl: string; studentShareUrl: string } {
  if ("jig" in asset) return asset.jig;
  if ("playlist" in asset) return asset.playlist;
  if ("course" in asset) return asset.course;
  // A resource is shared by the link of its first item; without one there is nothing to share.
  const first = firstResource(asset);
  const link = first === undefined ? "" : getLink(first);
  return { shareUrl: link, studentShareUrl: link };
}

/** Sets the flag, and clears it after three seconds, also when a later copy is newer or the popup is gone. */
export function setCopied(copied: Mutable<boolean>): void {
  copied.set(true);
  setTimeout(() => copied.set(false), COPIED_TIMEOUT_MS);
}

/** JigCode::to_string */
export function codeString(code: number): string {
  return String(code).padStart(6, "0");
}

function codeRoute(code: number): string {
  return routeToString({ Kids: { StudentCode: codeString(code) } });
}

/** The address shown for a code. */
export function codeUrl(code: number): string {
  return pagesUrl(REMOTE_TARGET) + codeRoute(code);
}

export function createShareState(asset: Asset) {
  const jig = assetJig(asset);
  const settings = jig?.jigData.defaultPlayerSettings;
  const urls = initialUrls(asset);
  const activePopup = createMutable<ActivePopup | undefined>(undefined);
  const studentCode = createMutable<number | undefined>(undefined);
  /** When the last code that was made stops working. */
  const codeExpiresAt = createMutable<string | undefined>(undefined);
  const copiedStudentUrl = createMutable(false);
  const copiedStudentCode = createMutable(false);
  const copiedEmbed = createMutable(false);
  const linkCopied = createMutable(false);
  const isUrlLoading = createMutable(false);
  const codeName = createMutable<string | null>(null);
  const qrDialog = createMutable<{ readonly code: string; readonly codeName: string | null } | undefined>(undefined);
  const direction = createMutable<TextDirection>(settings?.direction ?? "ltr");
  const scoring = createMutable(settings?.scoring ?? false);
  const shareUrl = createMutable(urls.shareUrl);
  const studentShareUrl = createMutable(urls.studentShareUrl);
  const isCodeLoading = createMutable(false);
  // Never cancelled: a request finishes after the popup's owner is gone, with its toast. The controls that start one are
  // disabled while it runs.
  const urlLoader = createAsyncLoader();
  const codeLoader = createAsyncLoader();

  /** Signs links for the settings on the switches; when that fails, the switches and the code go back to what they were. */
  const changeSettings = (change: () => void): void => {
    if (jig === undefined || isUrlLoading.get() || isCodeLoading.get()) return;
    const before = { direction: direction.get(), scoring: scoring.get(), code: studentCode.get() };
    change();
    studentCode.setNeq(undefined);
    isUrlLoading.set(true);
    urlLoader.load(async (run, client) => {
      const request = { direction: direction.get(), scoring: scoring.get() };
      const answer = toastOnErr(await run(client.noAuth("jig.ShareUrl", { jig_id: jig.id }, request)));
      if (answer.ok) {
        shareUrl.set(answer.value.shareUrl);
        studentShareUrl.set(answer.value.studentShareUrl);
      } else {
        direction.set(before.direction);
        scoring.set(before.scoring);
        studentCode.setNeq(before.code);
      }
      isUrlLoading.set(false);
    });
  };

  return {
    asset,
    activePopup,
    studentCode,
    codeExpiresAt,
    copiedStudentUrl,
    copiedStudentCode,
    copiedEmbed,
    linkCopied,
    isUrlLoading,
    isCodeLoading,
    codeName,
    qrDialog,
    direction,
    scoring,
    shareUrl,
    studentShareUrl,

    setDirection(value: TextDirection): void {
      changeSettings(() => direction.set(value));
    },
    setScoring(value: boolean): void {
      changeSettings(() => scoring.set(value));
    },
    generateStudentCode(): void {
      if (jig === undefined) return panic("Expected a JIG");
      if (isCodeLoading.get()) return;
      isCodeLoading.set(true);
      codeLoader.load(async (run, client) => {
        const request = {
          jigId: jig.id,
          name: codeName.get(),
          settings: { direction: direction.get(), scoring: scoring.get(), dragAssist: false },
        };
        const answer = toastOnErr(await run(client.withAuth("jig.codes.Create", {}, request)));
        if (answer.ok) {
          codeExpiresAt.set(answer.value.expires_at);
          studentCode.set(answer.value.index);
        }
        isCodeLoading.set(false);
      });
    },
    copyCodeUrl(): void {
      const code = studentCode.get();
      if (code === undefined) return;
      // The copied address has the iframe origin, the one shown the pages origin; they differ only in local dev.
      writeText(pagesUrlIframe(REMOTE_TARGET) + codeRoute(code));
      setCopied(copiedStudentUrl);
    },
    copyCode(): void {
      writeText(codeString(studentCode.get() ?? panic("copied a code that does not exist")));
      setCopied(copiedStudentCode);
    },
    /** Opens the dialog with the code's picture in place of the popup. */
    showQrCode(): void {
      qrDialog.set({ code: codeString(unwrapJi(studentCode.get())), codeName: codeName.get() });
      activePopup.set(undefined);
    },
    embedCode(): string {
      return `<iframe src="${studentShareUrl.signal()}" width="960" height="540" allow="autoplay; fullscreen; microphone" frameborder="0"></iframe>`;
    },
    /** paywall::can_play_asset, with the dialog when it fails. */
    canPlay(): boolean {
      const allowed = canPlayAsset(assetType(asset), assetPremium(asset));
      if (!allowed) dialogLimit(STR_PREMIUM_LIMIT);
      return allowed;
    },
    /** paywall::can_share_asset, with the dialog when it fails. */
    canShare(): boolean {
      const allowed = canShareAsset();
      if (!allowed) dialogLimit(STR_SHARE_LIMIT);
      return allowed;
    },
  };
}
