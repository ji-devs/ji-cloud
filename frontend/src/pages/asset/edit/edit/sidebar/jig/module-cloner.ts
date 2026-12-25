// Copies a module's draft into a JIG (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/jig/module_cloner.rs).
// Consumers: actions.ts (duplicate) and copy-paste-module.ts (paste). Cases: actions.test.ts.
import type { Client, JigId, LiteModule, ModuleId } from "../../../../../../contract/index";
import { unwrapOkJi } from "../../../../../../lib/crash";
import type { Run } from "../../../../../../lib/async-loader";

/** clone_module with the callers' unwrap: a failure of either request crashes the page. */
export async function cloneModule(run: Run, client: Client, originalId: ModuleId, jigId: JigId): Promise<LiteModule> {
  // Only a JIG's menu can copy a module, so the source is always one of a JIG.
  const draft = unwrapOkJi(await run(client.withAuth("module.GetDraft", { asset_type: "jig", module_id: originalId })));
  return unwrapOkJi(await run(client.withAuth("module.Create", {}, { jigId, body: draft.module.body })));
}
