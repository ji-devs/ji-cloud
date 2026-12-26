// Compile-time tests of the endpoint registry. A typed caller is sketched here only to prove the
// registry constrains it; the HTTP client itself lives elsewhere.

import type { EndpointKey, EndpointShape, Endpoints } from "../generated/endpoints";
import { endpointKeys, endpoints } from "../generated/endpoints";
import type { CreateResponse, NewSessionResponse, PlayerSessionInstanceCompleteRequest } from "../generated/types";
import { jigPlaySession, sessionLogin, userProfile } from "../generated/fixtures";
import { queryFixtures } from "../generated/query-fixtures";

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

// The value list and the type map have exactly the same keys (the Rust test proves the keys are
// exactly the endpoint impls in shared/rust).
export const sameKeys: Equal<(typeof endpointKeys)[number], EndpointKey> = true;

// Every entry has the documented shape.
type Shaped = { [K in EndpointKey]: Endpoints[K] extends EndpointShape ? true : false }[EndpointKey];
export const allShaped: Equal<Shaped, true> = true;

declare function call<K extends EndpointKey>(
  key: K,
  pathParams: Endpoints[K]["pathParams"],
  req: Endpoints[K]["req"],
): Endpoints[K]["res"];

const completeRequest: PlayerSessionInstanceCompleteRequest = {
  token: "t",
  session: jigPlaySession,
  playersName: "Ana",
};
export const complete: null = call("jig.codes.instance.Complete", {}, completeRequest);
// @ts-expect-error another endpoint's request type
export const wrongReq = call("jig.codes.instance.Complete", {}, sessionLogin);

export const created: CreateResponse = call("jig.Create", {}, { displayName: "x", language: "en", description: "", defaultPlayerSettings: { direction: "ltr", scoring: false, dragAssist: false } });
// @ts-expect-error another endpoint's response type
export const wrongRes: NewSessionResponse = call("jig.Create", {}, { displayName: "x", language: "en", description: "", defaultPlayerSettings: { direction: "ltr", scoring: false, dragAssist: false } });
// @ts-expect-error a response of a different shape (UserProfile has no csrf)
export const profileAsSession: NewSessionResponse = userProfile;

export const draft = call("module.GetDraft", { asset_type: "jig", module_id: "00000000-0000-4000-8000-00000000002a" }, null);
// @ts-expect-error module_id is missing
export const missingPart = call("module.GetDraft", { asset_type: "jig" }, null);
// @ts-expect-error an endpoint without path parts takes no path params
export const extraPart = call("jig.Count", { jig_id: "x" }, null);
// @ts-expect-error asset_type is one of the four path names
export const wrongPart = call("module.GetDraft", { asset_type: "lesson", module_id: "x" }, null);

// The runtime value agrees with the type map.
export const method: "PATCH" = endpoints["module.Update"].method;
export const rawUpload: { source: string } = endpoints["image.Upload"].flags.rawBody;
export const queryReq: "query" = endpoints["image.user.Create"].reqIn;
export const browseQuery: Endpoints["jig.Browse"]["req"] = queryFixtures["jig.Browse"].value;
export const verifyResetBody: { status: number; bodyType: string; source: string } =
  endpoints["user.VerifyResetEmail"].flags.successBodyDiffers;
export const excelFile: { source: string } = endpoints["admin.AdminUserExport"].flags.excelFile;
