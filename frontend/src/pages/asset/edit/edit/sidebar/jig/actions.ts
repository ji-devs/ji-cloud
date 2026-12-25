// The sidebar's requests for a JIG and the module editors' messages to it
// (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/jig/actions.rs).
//
// Consumers: sidebar.tsx (messages of any asset's cover too), menu/jig-menu.tsx (duplicate), header/header.tsx and ../../ai-panel (preview),
// ../spot/actions.ts. Cases: actions.test.ts.
import type {
  ApiResult,
  Client,
  EmptyError,
  JigPlayerOptions,
  LiteModule,
  ModuleId,
  ModuleKind,
  ModuleToJigEditorMessage,
  ModuleUpdateRequest,
} from "../../../../../../contract/index";
import { panic, unwrapOkJi } from "../../../../../../lib/crash";
import { isDebugLog, REMOTE_TARGET } from "../../../../../../lib/env";
import type { EditableJig } from "../../../../../../lib/editable-asset/index";
import { convertToBody } from "../../../../../../lib/module-body/index";
import { goToRouteJig, setRouteJig } from "../../actions";
import { createSpot, type SidebarSpot } from "../../state";
import type { Sidebar } from "../state";
import { cloneModule } from "./module-cloner";

export function updateModule(client: Client, moduleId: ModuleId, request: ModuleUpdateRequest): Promise<ApiResult<null, EmptyError>> {
  return client.withAuth("module.Update", { module_id: moduleId }, request);
}

/** populate_added_module: puts the module before the last spot, which is taken to be the empty one, and opens it. */
function populateAddedModule(sidebar: Sidebar, module: LiteModule): void {
  const { spots } = sidebar.editor;
  const current = spots.get();
  const at = current.length - 1;
  if (at < 0) panic("insertion index is out of bounds");
  spots.set([...current.slice(0, at), createSpot(module), ...current.slice(at)]);
  // Legacy behavior: the URL keeps the page it had (entry/asset/edit/src/edit/sidebar/jig/actions.rs:176-179,
  // PB-Q-asset-edit-14).
  setRouteJig(sidebar.editor, { Module: module.id });
}

export function duplicateModule(sidebar: Sidebar, moduleId: ModuleId): void {
  sidebar.loader.load(async (run, client) => {
    populateAddedModule(sidebar, await cloneModule(run, client, moduleId, sidebar.editor.jigId));
  });
}

/** use_module_as: a new module of `kind` from the content of a card module. */
export function useModuleAs(sidebar: Sidebar, kind: ModuleKind, sourceId: ModuleId): void {
  sidebar.loader.load(async (run, client) => {
    const fail = (): void => {
      if (isDebugLog(REMOTE_TARGET)) console.error("request to create module failed!");
    };
    const source = await run(client.withAuth("module.GetDraft", { asset_type: "jig", module_id: sourceId }));
    if (!source.ok) return fail();
    const body = unwrapOkJi(convertToBody(source.value.module.body, kind));
    const created = await run(client.withAuth("module.Create", {}, { jigId: sidebar.editor.jigId, body }));
    if (!created.ok) return fail();
    populateAddedModule(sidebar, {
      id: created.value.id,
      stable_id: created.value.stable_id,
      kind,
      is_complete: source.value.module.is_complete,
    });
  });
}

/** get_player_options: the preview plays the draft with the settings as they are on this page. */
export function getPlayerOptions(jig: EditableJig): JigPlayerOptions {
  return {
    draft_or_live: "Draft",
    play_token: null,
    players_name: null,
    is_student: false,
    quota: false,
    direction: jig.direction.get() === "rtl" ? "RightToLeft" : "LeftToRight",
    scoring: jig.scoring.get(),
    drag_assist: jig.dragAssist.get(),
  };
}

/**
 * The id of a spot's module.
 * Legacy behavior: a JIG of a playlist and a unit of a course crash the page, which happens when a module other than the
 * cover reports itself there (entry/asset/edit/src/edit/sidebar/jig/actions.rs:104-111, PB-Q-asset-edit-20).
 */
function spotModuleId({ item }: SidebarSpot): ModuleId | undefined {
  if (item === null) return undefined;
  if ("module" in item) return item.module.id;
  if ("cover" in item) return item.cover.id;
  return panic(`internal error: entered unreachable code: Only ${"jig" in item ? "modules" : "Units"} should be here`);
}

/**
 * on_iframe_message.
 * Legacy behavior: "Next" and "AppendModule" crash the page in the editor of a playlist or course
 * (entry/asset/edit/src/edit/sidebar/jig/actions.rs:94-96, 124-131, PB-Q-asset-edit-21).
 */
export function onJigEditorMessage(sidebar: Sidebar, message: ModuleToJigEditorMessage): void {
  if (message === "Next") {
    goToRouteJig(sidebar.editor, "Landing");
  } else if ("AppendModule" in message) {
    populateAddedModule(sidebar, message.AppendModule);
  } else {
    const [moduleId, isComplete] = message.Complete;
    const spot = sidebar.editor.spots.get().find((candidate) => spotModuleId(candidate) === moduleId);
    spot?.isIncomplete.setNeq(!isComplete);
  }
}
