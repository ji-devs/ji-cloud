// Copies a module's draft into a JIG (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/jig/module_cloner.rs).
// Consumers: actions.ts (duplicate) and copy-paste-module.ts (paste). Cases: actions.test.ts.
import type { Client, JigId, LiteModule, ModuleId } from "../../../../../../contract/index";
import { unwrapOkJi } from "../../../../../../lib/crash";
import type { Run } from "../../../../../../lib/async-loader";

/** clone_module with the callers' unwrap: a failure of either request crashes the page. */
export async function cloneModule(run: Run, client: Client, originalId: ModuleId, jigId: JigId): Promise<LiteModule> {
  // Only a JIG's menu can copy a module, so the source is always one of a JIG.
  const draft = unwrapOkJi(await run(client.withAuth("module.GetDraft", { asset_type: "jig", module_id: originalId })));
  const { body } = draft.module;
  const copy = unwrapOkJi(await run(client.withAuth("module.Create", {}, { jigId, body })));
  // The body doesn't have the source of a Custom Activity. Without it, the copy plays all the same.
  if ("htmlPackage" in body) {
    await run(client.withAuth("html_package.CopySource", { jig_id: jigId, module_id: copy.id }, { fromModuleId: originalId }));
  }
  return copy;
}
