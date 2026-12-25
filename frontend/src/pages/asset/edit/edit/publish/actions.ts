// What the publish form does (frontend/apps/crates/entry/asset/edit/src/edit/publish/pre_publish/actions/*.rs).
//
// Owns: loading the form, saving the draft, publishing, and the ways out of the form. Consumers: pre-publish.tsx and the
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
import { setRouteCourse, setRouteJig, setRoutePlaylist, setRouteResource } from "../actions";
import type { AssetEditState } from "../state";
import { type PublishData, type PublishForm } from "./state";

const STR_JIG_LIMIT = "Wanting to create more than 3 JIGs? Upgrade to Pro to publish unlimited JIGs.";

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
 * chosen here, so an asset that has any was here before, and keeps what its teacher chose. A course has none to tell by.
 */
function setDefaultValues(asset: EditableAsset, meta: MetadataResponse): void {
  if (asset.publishedAt.get() !== null) return;
  if (asset.kind !== "course") {
    const affiliations = editableAssetAffiliations(asset);
    if (affiliations.get().size > 0) return;
    affiliations.set(new Set(meta.affiliations.map(({ id }) => id)));
  }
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

// ---------- save ----------

/** save_async: the whole draft. A refused save crashes the page. */
async function saveNow({ asset }: PublishForm, run: Run, client: Client): Promise<void> {
  switch (asset.kind) {
    case "jig":
      unwrapOkJi(await run(client.withAuth("jig.UpdateDraftData", { jig_id: asset.id }, asset.toUpdateRequest())));
      break;
    case "resource":
      unwrapOkJi(await run(client.withAuth("resource.UpdateDraftData", { resource_id: asset.id }, asset.toUpdateRequest())));
      break;
    case "playlist":
      unwrapOkJi(await run(client.withAuth("playlist.UpdateDraftData", { playlist_id: asset.id }, asset.toUpdateRequest())));
      break;
    case "course":
      unwrapOkJi(await run(client.withAuth("course.UpdateDraftData", { course_id: asset.id }, asset.toUpdateRequest())));
      break;
  }
}

export function saveDraft(form: PublishForm): void {
  form.loader.load((run, client) => saveNow(form, run, client));
}

// ---------- publish ----------

/**
 * form_invalid.
 * Legacy behavior: a course has no age ranges, and asking for them crashes the page, so a course with a name can never be
 * published (frontend/apps/crates/entry/asset/edit/src/edit/publish/pre_publish/actions/mod.rs:93-99, PB-Q-asset-edit-01).
 */
function isFormInvalid({ asset }: PublishForm): boolean {
  return asset.displayName.get() === "" || editableAssetAgeRanges(asset).get().size === 0 || asset.language.get() === "";
}

/** is_ready_to_publish: follows the modules and the cover. */
export function isReadyToPublish({ asset }: PublishForm): boolean {
  return asset.kind === "jig" ? asset.modules.signal().every((module) => module.is_complete) : asset.cover.signal() !== null;
}

/** publish_jig: undefined after the paywall. */
async function publishJig(jigId: string, run: Run, client: Client): Promise<Asset | undefined> {
  const { result, status } = await run(client.withAuthStatus("jig.Publish", { jig_id: jigId }));
  if (status === 402) {
    // Legacy behavior: the draft is saved by now (frontend/apps/crates/entry/asset/edit/src/edit/publish/pre_publish/
    // actions/mod.rs:157-164, PB-Q-asset-edit-40).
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
  if (isFormInvalid(form)) {
    submissionTried.set(true);
    form.showMissingInfo.set(true);
    return;
  }
  form.loader.load(async (run, client) => {
    await run(refreshUser({ client }));
    if (asset.kind === "jig" && asset.publishedAt.get() === null && !canPublishJig(withUser((user) => user.jig_count) ?? 0)) {
      dialogLimit(STR_JIG_LIMIT);
      return;
    }
    await saveNow(form, run, client);
    const published = await publishAsset(asset, run, client);
    if (published === undefined) return;
    fillFromAsset(asset, published);
    form.onPublished(published);
    submissionTried.set(false);
  });
}

// ---------- the ways out ----------

/** navigate_to_cover: the page changes, the URL does not (PB-Q-asset-edit-14). */
export function navigateToCover({ editor, asset }: PublishForm): void {
  const cover = asset.cover.get();
  switch (asset.kind) {
    case "jig":
      return setRouteJig(editor, cover === null ? "Landing" : { Module: cover.id });
    case "resource":
      return setRouteResource(editor, { Cover: unwrapJi(cover).id });
    case "playlist":
      return setRoutePlaylist(editor, { Cover: unwrapJi(cover).id });
    case "course":
      return setRouteCourse(editor, { Cover: unwrapJi(cover).id });
  }
}

/** "Publish later". Legacy behavior: the URL's change then builds the whole editor again (PB-Q-asset-edit-15,
 * frontend/apps/crates/entry/asset/edit/src/edit/publish/pre_publish/dom/mod.rs:274-301). */
export function publishLater({ editor, asset }: PublishForm): void {
  switch (asset.kind) {
    case "jig":
      setRouteJig(editor, "Landing");
      return goToUrl(routeToString({ Asset: { Edit: { Jig: [asset.id, "Landing"] } } }));
    case "resource":
      setRouteResource(editor, "Landing");
      return goToUrl(routeToString({ Asset: "ResourceGallery" }));
    case "playlist":
      setRoutePlaylist(editor, "Landing");
      // The page changes first, so the picker of this editor searches once before the next editor's does (PB-Q-asset-edit-15).
      return queueMicrotask(() => goToUrl(routeToString({ Asset: { Edit: { Playlist: [asset.id, "Landing"] } } })));
    case "course":
      setRouteCourse(editor, "Landing");
      return goToUrl(routeToString({ Asset: { Edit: { Course: [asset.id, "Landing"] } } }));
  }
}
