// What the publish form does (frontend/apps/crates/entry/asset/edit/src/edit/publish/pre_publish/actions/*.rs).
//
// Owns: loading the form, publishing, and the ways out of the form. Consumers: pre-publish.tsx and the
// form's fields. Cases: publish.test.tsx.
import type { Asset, Category, CategoryId, Client, MetadataResponse } from "../../../../../contract/index";
import type { Run } from "../../../../../lib/async-loader";
import { refreshUser, withUser } from "../../../../../lib/auth";
import { unwrapJi, unwrapOkJi } from "../../../../../lib/crash";
import { editableAssetAffiliations, editableAssetAgeRanges, fillFromAsset, type EditableAsset } from "../../../../../lib/editable-asset/index";
import { canPublishJig } from "../../../../../lib/paywall";
import { goToUrl, routeToString } from "../../../../../lib/routes";
import { sideEffectStatusCode } from "../../../../../lib/side-effect-status-code";
import { dialogLimit } from "../../../../../ui/paywall-dialog/paywall-dialog";
import { goToRoute, setRouteResource } from "../actions";
import { landingRoute, type AssetEditState } from "../state";
import { saveNow, type PublishData, type PublishForm } from "./state";

const STR_MISSING_INFO = "Please fill in the missing information.";
const STR_NO_RESOURCE = "Please add a file or a link first.";
const STR_JIG_LIMIT = "Wanting to publish more JIGs? Upgrade to Pro to publish unlimited JIGs.";

// ---------- load ----------

function addLabels(categories: readonly Category[], labels: Map<CategoryId, string>, parents: string): void {
  for (const { id, name, children } of categories) {
    const label = parents + name;
    labels.set(id, label);
    addLabels(children ?? [], labels, `${label}/`);
  }
}

/**
 * The choices an asset starts with, on its first visit to the form: public, and for everyone. Affiliations are only ever
 * chosen here, so an asset that has any was here before, and keeps what its teacher chose. A course has none, and is made
 * public when it is created.
 */
function setDefaultValues(asset: EditableAsset, meta: MetadataResponse): void {
  if (asset.kind === "course" || asset.publishedAt.get() !== null) return;
  const affiliations = editableAssetAffiliations(asset);
  if (affiliations.get().size > 0) return;
  affiliations.set(new Set(meta.affiliations.map(({ id }) => id)));
  asset.privacyLevel.set("public");
}

/** PrePublish::load_data, once the draft has arrived. A failed request crashes the page. */
export async function loadPublishData({ asset }: AssetEditState, run: Run, client: Client): Promise<PublishData> {
  const [categoryAnswer, metaAnswer] = await Promise.all([
    run(client.withAuth("category.Get", {}, { ids: "", scope: "Descendants" })),
    run(client.withAuth("meta.Get", {})),
  ]);
  const { categories } = unwrapOkJi(categoryAnswer);
  const categoryLabels = new Map<CategoryId, string>();
  addLabels(categories, categoryLabels, "");
  const meta = unwrapOkJi(metaAnswer);
  setDefaultValues(asset, meta);
  return { categories, categoryLabels, ages: meta.age_ranges, resourceTypes: meta.resource_types };
}

// ---------- publish ----------

/** What keeps the form from being published, for its message. A course has no age ranges to choose. */
function missingInfo({ asset }: PublishForm): string | undefined {
  const lacksAges = asset.kind !== "course" && editableAssetAgeRanges(asset).get().size === 0;
  if (asset.displayName.get() === "" || lacksAges || asset.language.get() === "") return STR_MISSING_INFO;
  return asset.kind === "resource" && asset.additionalResources.get().length === 0 ? STR_NO_RESOURCE : undefined;
}

/** is_ready_to_publish: follows the modules, which only the sidebar keeps up to date, and the cover. */
export function isReadyToPublish({ asset, editor }: PublishForm): boolean {
  return asset.kind === "jig" ? editor.spots.signal().every((spot) => !spot.isIncomplete.signal()) : asset.cover.signal() !== null;
}

/** publish_jig: undefined after the paywall. */
async function publishJig(jigId: string, run: Run, client: Client): Promise<Asset | undefined> {
  const { result, status } = await run(client.withAuthStatus("jig.Publish", { jig_id: jigId }));
  if (status === 402) {
    // The draft is saved by now, like after every change in the form.
    dialogLimit(STR_JIG_LIMIT);
    return undefined;
  }
  await run(sideEffectStatusCode(status));
  unwrapOkJi(result);
  await run(refreshUser({ client }));
  return { jig: unwrapOkJi(await run(client.withAuth("jig.GetDraft", { jig_id: jigId }))) };
}

async function publishAsset(asset: EditableAsset, run: Run, client: Client): Promise<Asset | undefined> {
  switch (asset.kind) {
    case "jig":
      return publishJig(asset.id, run, client);
    case "resource":
      unwrapOkJi(await run(client.withAuth("resource.Publish", { resource_id: asset.id })));
      return { resource: unwrapOkJi(await run(client.withAuth("resource.GetDraft", { resource_id: asset.id }))) };
    case "playlist":
      unwrapOkJi(await run(client.withAuth("playlist.Publish", { playlist_id: asset.id })));
      return { playlist: unwrapOkJi(await run(client.withAuth("playlist.GetDraft", { playlist_id: asset.id }))) };
    case "course":
      unwrapOkJi(await run(client.withAuth("course.Publish", { course_id: asset.id })));
      return { course: unwrapOkJi(await run(client.withAuth("course.GetDraft", { course_id: asset.id }))) };
  }
}

export function publish(form: PublishForm): void {
  const { asset, submissionTried } = form;
  const missing = missingInfo(form);
  if (missing !== undefined) {
    submissionTried.set(true);
    form.missingInfo.set(missing);
    return;
  }
  form.loader.load(async (run, client) => {
    await run(refreshUser({ client }));
    if (asset.kind === "jig" && asset.publishedAt.get() === null && !(await run(canPublishJig(withUser((user) => user.jig_count) ?? 0)))) {
      dialogLimit(STR_JIG_LIMIT);
      return;
    }
    if (!(await saveNow(asset, run, client))) return;
    const published = await publishAsset(asset, run, client);
    if (published === undefined) return;
    fillFromAsset(asset, published);
    form.onPublished(published);
    submissionTried.set(false);
  });
}

// ---------- the ways out ----------

/** navigate_to_cover. A JIG without a cover shows its first activity as its picture; the pen then goes to where a cover can be added. */
export function navigateToCover({ editor, asset }: PublishForm): void {
  const cover = asset.cover.get();
  switch (asset.kind) {
    case "jig":
      return goToRoute(editor, { Jig: [asset.id, cover?.kind !== "Cover" ? "Landing" : { Module: cover.id }] });
    case "resource":
      return goToRoute(editor, { Resource: [asset.id, { Cover: unwrapJi(cover).id }] });
    case "playlist":
      return goToRoute(editor, { Playlist: [asset.id, { Cover: unwrapJi(cover).id }] });
    case "course":
      return goToRoute(editor, { Course: [asset.id, { Cover: unwrapJi(cover).id }] });
  }
}

/** "Publish later": back to the editor's first page. A resource has none, only the list of resources. */
export function publishLater({ editor, asset }: PublishForm): void {
  if (asset.kind !== "resource") return goToRoute(editor, landingRoute(editor));
  setRouteResource(editor, "Landing");
  goToUrl(routeToString({ Asset: "ResourceGallery" }));
}
