// The sidebar of the first step: the folder picker, the source, what a folder needs, and the same as a text for an AI that
// makes one.
//
// Consumers: ./sidebar.tsx. Cases: ../../editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { limit } from "../../../../../../lib/limits";
import { onCapture } from "../../../../../../lib/listen";
import { ButtonRect } from "../../../../../../ui/button-rect/button-rect";
import { FaIcon } from "../../../../../../ui/fa-icon/fa-icon";
import { copyWithToast } from "../../../../../../ui/toasts/copy";
import { FolderButton } from "../folder-button";
import type { Base } from "../state";
import { rulesForAi, type PackageRoom } from "./rules-for-ai";
import { SourceSection } from "./source-section";
import styles from "./folder-help.module.css";

const STR_CHOOSE = "Choose a folder";
const STR_CHOOSE_ANOTHER = "Change folder";
const STR_NEEDS = "What goes in the activity’s folder";
const STR_ROOM = ({ files, packageMb, fileMb }: PackageRoom): string => `Up to ${files} files and ${packageMb} MB, with ${fileMb} MB at most in one file. No videos.`;
const NEEDS: readonly { readonly icon: string; readonly text: () => string }[] = [
  { icon: "fa-regular fa-house", text: () => "A page called index.html, at the top. The activity starts there." },
  { icon: "fa-regular fa-cubes", text: () => "Everything it uses: code, pictures, sounds, fonts and 3D models." },
  { icon: "fa-regular fa-wifi-slash", text: () => "Nothing from the internet. Links and online services don’t work." },
  { icon: "fa-regular fa-weight-hanging", text: () => STR_ROOM(packageRoom()) },
];
const STR_AI = "Making it with AI?";
const STR_AI_HELP = "Give your AI these rules first, and what it makes will fit.";
const STR_COPY = "Copy the rules";
const STR_COPIED = "Copied. Paste it into your AI.";

/** Tracked. */
const packageRoom = (): PackageRoom => ({ files: limit("packageFiles"), packageMb: limit("packageMb"), fileMb: limit("packageFileMb"), textMb: limit("packageTextMb") });

export function FolderHelp(props: { readonly base: Base }): JSX.Element {
  return (
    <div class={styles["help"]}>
      <div class={styles["choose"]}>
        <FolderButton upload={props.base.upload} kind="outline" label={props.base.package.signal() === null ? STR_CHOOSE : STR_CHOOSE_ANOTHER} />
      </div>
      <Show when={props.base.package.signal() !== null ? props.base.source.signal() : null}>{(source) => <SourceSection source={source()} />}</Show>
      <section>
        <h3 class={styles["heading"]}>{STR_NEEDS}</h3>
        <ul class={styles["needs"]}>
          <For each={NEEDS}>
            {({ icon, text }) => (
              <li class={styles["need"]}>
                <FaIcon icon={icon} host={{ class: styles["icon"], "aria-hidden": "true" }} />
                <span>{text()}</span>
              </li>
            )}
          </For>
        </ul>
      </section>
      <section class={styles["ai"]}>
        <h3 class={styles["heading"]}>{STR_AI}</h3>
        <p class={styles["text"]}>{STR_AI_HELP}</p>
        <ButtonRect color="blue" kind="text" testId="htmlPackage.copyRules" host={{ ref: onCapture("click", () => void copyWithToast(rulesForAi(packageRoom()), STR_COPIED)) }}>
          <FaIcon icon="fa-regular fa-copy" />
          {STR_COPY}
        </ButtonRect>
      </section>
    </div>
  );
}
