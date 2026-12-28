// The field for the link of a chosen host: a share link, an <iframe> snippet or a bare id.
//
// Owns: render_<host>_input of components/src/module/_groups/design/edit/embed/select/embeds/*.rs, which differ only in
// the host's parser. Consumers: ../select.tsx. Cases: ../select.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { onCapture } from "../../../../../../../lib/listen";
import type { Mutable } from "../../../../../../../lib/mutable";
import { logInfo } from "../../../../../../shell/edit/log";
import { EMBED_URL_PARSERS, type PartialEmbedHost } from "../../../../../../systems/stickers/embed/types/types";
import { setLink } from "../actions";
import styles from "../select.module.css";
import type { EmbedSelectState } from "../state";

export interface LinkInputProps<T> {
  /** Everything here is read once. */
  state: EmbedSelectState<T>;
  host: PartialEmbedHost;
  /** Whether the text is no link of the host. The last good link stays on the board meanwhile. */
  error: Mutable<boolean>;
}

export function LinkInput<T>(props: LinkInputProps<T>): JSX.Element {
  const { state, host, error } = untrack(() => ({ ...props }));
  const { url } = host.embed;
  const onInput = (element: HTMLTextAreaElement): void => {
    const link = EMBED_URL_PARSERS[host.kind].tryParse(element.value);
    // Only this host's field logs (select/embeds/vimeo.rs:28).
    if (host.kind === "Vimeo") logInfo(`${element.value} = ${link.ok ? `Ok(VimeoUrl(${JSON.stringify(link.value)}))` : "Err()"}`);
    error.set(!link.ok && element.value.trim() !== "");
    setLink(state, url, link);
  };
  return (
    <textarea
      data-shadow
      form=""
      class={styles["textarea"]}
      placeholder="Place the link here"
      // Not reactive: a wrong text stays in the field.
      value={url.get() ?? ""}
      ref={(element) => onCapture("input", () => onInput(element))(element)}
      data-testid="embedSelect.url"
    />
  );
}
