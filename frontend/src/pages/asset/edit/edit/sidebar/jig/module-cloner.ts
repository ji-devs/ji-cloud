// Copies a module's draft into a JIG (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/jig/module_cloner.rs).
// Consumers: actions.ts (duplicate) and copy-paste-module.ts (paste). Cases: actions.test.ts.
import type { Client, JigId, LiteModule, ModuleId } from "../../../../../../contract/index";
import { unwrapOkJi } from "../../../../../../lib/crash";
import type { Run } from "../../../../../../lib/async-loader";
import { notice } from "../../../../../../ui/toasts/toasts";

/** What a person hears when an activity is hidden from them. */
export const STR_HIDDEN = "This activity isn't available right now.";

/** The status of module.Create for a kind that an admin has hidden (error::ModuleCreate). */
export const HIDDEN = 409;

/**
 * clone_module with the callers' unwrap: a failure of either request crashes the page. A hidden activity cannot be copied:
 * the person hears so, and there is no copy.
 */
export async function cloneModule(run: Run, client: Client, originalId: ModuleId, jigId: JigId): Promise<LiteModule | undefined> {
  // Only a JIG's menu can copy a module, so the source is always one of a JIG.
  const draft = unwrapOkJi(await run(client.withAuth("module.GetDraft", { asset_type: "jig", module_id: originalId })));
  const { body } = draft.module;
  const { result, status } = await run(client.withAuthStatus("module.Create", {}, { jigId, body }));
  if (status === HIDDEN) {
    notice(STR_HIDDEN);
    return undefined;
  }
  const copy = unwrapOkJi(result);
  // The body doesn't have the source of a Custom Activity. Without it, the copy plays all the same.
  if ("htmlPackage" in body) {
    await run(client.withAuth("html_package.CopySource", { jig_id: jigId, module_id: copy.id }, { fromModuleId: originalId }));
  }
  return copy;
}
