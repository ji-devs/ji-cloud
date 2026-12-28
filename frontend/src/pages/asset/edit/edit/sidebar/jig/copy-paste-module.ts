// "Copy to another Jig" and "Paste from another JIG"
// (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/jig/copy_paste_module.rs).
//
// External contract: localStorage COPY_MODULE is "<asset uuid>,<module uuid>" and is read by editors of other tabs.
// Consumer: menu/jig-menu.tsx. Cases: actions.test.ts.
import { decodeCopyModule, encodeCopyModule, STORAGE_KEY_COPY_MODULE, StorageValueError, type ModuleId } from "../../../../../../contract/index";
import { panic, rethrowIfCrash, unwrapJi, unwrapOkJi } from "../../../../../../lib/crash";
import { isDebugLog, REMOTE_TARGET } from "../../../../../../lib/env";
import { getLocalStorage } from "../../../../../../lib/storage";
import type { Sidebar } from "../state";
import { populateAddedModule } from "./actions";
import { cloneModule } from "./module-cloner";

export function copyModule(sidebar: Sidebar, moduleId: ModuleId): void {
  const storage = unwrapOkJi(getLocalStorage());
  try {
    storage.setItem(STORAGE_KEY_COPY_MODULE, encodeCopyModule(sidebar.editor.jigId, moduleId));
  } catch (error) {
    rethrowIfCrash(error);
    unwrapJi(null);
  }
}

function getModuleToPaste(): ModuleId | undefined {
  const stored = unwrapOkJi(getLocalStorage()).getItem(STORAGE_KEY_COPY_MODULE);
  try {
    return decodeCopyModule(stored);
  } catch (error) {
    rethrowIfCrash(error);
    // Legacy behavior: a stored value of another shape crashes the page (copy_paste_module.rs:32-34, PB-T032-002).
    if (error instanceof StorageValueError && error.crash === "index") panic("index out of bounds: the len is 1 but the index is 1");
    return unwrapJi<string>(null);
  }
}

export function pasteModule(sidebar: Sidebar): void {
  const moduleId = getModuleToPaste();
  if (moduleId === undefined) {
    if (isDebugLog(REMOTE_TARGET)) console.warn("No module to paste");
    return;
  }
  sidebar.loader.load(async (run, client) => {
    // The server puts it at the end too.
    const copy = await cloneModule(run, client, moduleId, sidebar.editor.jigId);
    if (copy !== undefined) populateAddedModule(sidebar, copy);
  });
}
