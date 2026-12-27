// PostToolUse hook: after an edit to a file that Fastly's rules for Custom Activities are made from,
// tells Claude that merging doesn't bring it to Fastly. Says nothing about any other file.
import { readFileSync } from "node:fs";

const { tool_input: input } = JSON.parse(readFileSync(0, "utf8"));
const path = (input?.file_path ?? "").replaceAll("\\", "/");
const [, file] = /\/backend\/html-packages\/(policy\.js|serve\.js|file-types\.json|cdn\/(?:vcl\.js|services\.json))$/.exec(path) ?? [];

if (file) {
  const what =
    file === "serve.js"
      ? "Fastly doesn't use serve.js: its own rules in cdn/vcl.js do the same job. If this changes what is given out or refused, change vcl.js too."
      : "Fastly's rules for Custom Activities are made from this file, and merging doesn't bring them to Fastly.";
  const additionalContext = `${what} After the merge, a person has to run cdn/setup.js: see "Changing the rules" in documentation/docs/architecture/how-it-runs/html-packages.md. Tell them so when you finish, and in the pull request.`;
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "PostToolUse", additionalContext } }));
}
