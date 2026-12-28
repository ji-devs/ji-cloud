// A Custom Activity: a small site that the app made, uploaded and had checked before.
import * as z from "zod/v4";
import { htmlPackageBodyExt } from "../../../../frontend/src/lib/module-body/html-package";
import { ToolError } from "../errors";
import { COMMON_FIELDS, defineKind, readAssist, writeAssist } from "./kind";

const { feedback: _feedback, feedbackRecording: _feedbackRecording, ...FIELDS } = COMMON_FIELDS;

export const customActivity = defineKind({
  ext: htmlPackageBodyExt,
  schema: z.strictObject({ ...FIELDS, customActivityId: z.uuid().optional(), name: z.string().min(1).max(100).optional() }),
  modeOf: () => null,
  apply: async (content, input, isNew) => {
    content.instructions = await writeAssist(content.instructions, "instructions", input);
    if (input.customActivityId !== undefined) {
      content.package = { id: input.customActivityId, name: input.name ?? content.package?.name ?? "Custom Activity" };
      content.upload = null;
    } else if (isNew) throw new ToolError("`customActivityId` is missing. Upload the activity first: see get_guide(\"custom-activity\").");
    else if (input.name !== undefined && content.package !== null) content.package.name = input.name;
  },
  read: async ({ instructions, package: made }) => ({
    ...readAssist("instructions", instructions),
    ...(made === null ? {} : { customActivityId: made.id, name: made.name }),
  }),
});
