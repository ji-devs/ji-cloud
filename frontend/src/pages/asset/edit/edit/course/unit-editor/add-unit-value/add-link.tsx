// The address that a unit links to
// (frontend/apps/crates/entry/asset/edit/src/edit/course/unit_editor/add_unit_value/add_link).
// Consumer: add-unit-value.tsx. Cases: ../unit-editor.test.tsx.
import type { JSX } from "@solidjs/web";
import type { AsyncLoader } from "../../../../../../../lib/async-loader";
import { onCapture } from "../../../../../../../lib/listen";
import type { UnitEditorState } from "../state";

const HTTPS = "https://";

/**
 * The address as the url crate read it. Chromium's URL takes a host with a space, a "|" or the like and writes it with a
 * "%", which no host of a web address can hold; the crate refused such a host, and the API still does.
 */
function parse(text: string): string | undefined {
  if (!URL.canParse(text)) return undefined;
  const url = new URL(text);
  return /^(?:https?|wss?|ftp):$/.test(url.protocol) && url.hostname.includes("%") ? undefined : url.href;
}

/** Url::from_str, with "https://" put before a text without a scheme; undefined for an address that cannot be read. */
export function readLink(text: string): string | undefined {
  const hasScheme = /^[a-z][a-z\d+.-]*:/i.test(text.replace(/[\t\n\r]/g, ""));
  return parse(hasScheme ? text : HTTPS + text);
}

export interface AddLinkProps {
  /** All read once. */
  readonly state: UnitEditorState;
  readonly loader: AsyncLoader;
  readonly link: string | null;
}

export function AddLink(props: AddLinkProps): JSX.Element {
  const { state, loader, link } = props;
  const read = (textarea: HTMLTextAreaElement): void => {
    const value = readLink(textarea.value.trim());
    // The attribute has no look. An address that cannot be read leaves the unit with the one it had.
    textarea.toggleAttribute("error", value === undefined);
    if (value !== undefined) {
      // In the next task: the field is made again with the address as it is read.
      loader.load(async () => state.value.set({ kind: "link", link: value }));
    }
  };
  return (
    <div>
      <textarea
        data-slot="textarea"
        data-testid="unitEditor.link"
        spellcheck={false}
        style={{
          width: "95%",
          "background-color": "var(--light-blue-2)",
          "border-radius": "8px",
          padding: "10px 15px",
          "font-size": "16px",
          "font-weight": "500",
          color: "var(--dark-gray-6)",
          border: "0",
          height: "100px",
          resize: "none",
        }}
        defaultValue={link ?? ""}
        ref={(textarea) => onCapture("change", () => read(textarea))(textarea)}
      />
    </div>
  );
}
