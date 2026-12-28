// The sidebar's requests for a JIG and the module editors' messages to it
// (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/jig/actions.rs).
//
// Consumers: sidebar.tsx (messages of any asset's cover too), menu/jig-menu.tsx (duplicate), header/header.tsx and ../../ai-panel (preview),
// ../spot/actions.ts, ../spot/sidebar-spot.tsx (the game of a wheel). Cases: actions.test.ts.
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
import { isWheel, wheelGame } from "../../../../../../lib/module-body/wheel-game";
import { goToRoute, goToRouteJig } from "../../actions";
import { createSpot, landingRoute, type AssetEditState, type SidebarSpot } from "../../state";
import type { Sidebar } from "../state";
import { cloneModule } from "./module-cloner";

export function updateModule(client: Client, moduleId: ModuleId, request: ModuleUpdateRequest): Promise<ApiResult<null, EmptyError>> {
  return client.withAuth("module.Update", { module_id: moduleId }, request);
}

/** populate_added_module: puts the module before the last spot, which is taken to be the empty one, and opens it. */
export function populateAddedModule(sidebar: Sidebar, module: LiteModule): void {
  const { spots } = sidebar.editor;
  const current = spots.get();
  const at = current.length - 1;
  if (at < 0) panic("insertion index is out of bounds");
  spots.set([...current.slice(0, at), createSpot(module), ...current.slice(at)]);
  goToRouteJig(sidebar.editor, { Module: module.id });
}

export function duplicateModule(sidebar: Sidebar, moduleId: ModuleId): void {
  sidebar.loader.load(async (run, client) => {
    const copy = await cloneModule(run, client, moduleId, sidebar.editor.jigId);
    if (copy !== undefined) populateAddedModule(sidebar, copy);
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

/** The id of a spot's module; a JIG of a playlist and a unit of a course have none. */
function spotModuleId({ item }: SidebarSpot): ModuleId | undefined {
  if (item === null) return undefined;
  if ("module" in item) return item.module.id;
  return "cover" in item ? item.cover.id : undefined;
}

/** Reads which game a wheel is. It keeps the name it has when that fails. */
export async function loadGame({ deps }: AssetEditState, { module, game }: SidebarSpot): Promise<void> {
  if (module === null || !isWheel(module.kind)) return;
  const answer = await deps.client.withAuth("module.GetDraft", { asset_type: "jig", module_id: module.id });
  if (answer.ok) game.setNeq(wheelGame(answer.value.module.body));
}

/** on_iframe_message. The only module of a playlist or a course is its cover, which appends nothing. */
export function onJigEditorMessage(sidebar: Sidebar, message: ModuleToJigEditorMessage): void {
  if (message === "Next") {
    goToRoute(sidebar.editor, landingRoute(sidebar.editor));
  } else if ("AppendModule" in message) {
    if (sidebar.editor.asset.kind === "jig") populateAddedModule(sidebar, message.AppendModule);
  } else {
    const [moduleId, isComplete] = message.Complete;
    const spot = sidebar.editor.spots.get().find((candidate) => spotModuleId(candidate) === moduleId);
    if (spot === undefined) return;
    spot.isIncomplete.setNeq(!isComplete);
    // Sent after every save, which can be the one that chose the game.
    void loadGame(sidebar.editor, spot);
  }
}
