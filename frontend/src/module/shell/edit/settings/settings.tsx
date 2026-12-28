// The settings step of a module editor: lines of buttons with a rule between them.
//
// Owns: render_settings (components/src/module/_common/edit/settings/dom.rs) and its element
// (elements/src/module/_common/edit/widgets/settings/container.ts).
// Consumers: the settings sidebars of the groups and kinds. Cases: settings.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import { Button } from "./button/button";
import { ModuleSettingsLine } from "./module-settings-line";
import styles from "./settings.module.css";
import type { ModuleSettings } from "./state";

export function Settings(props: { readonly state: ModuleSettings; readonly host?: HostProps | undefined }): JSX.Element {
  const root = hostAttrs("ModuleSettings", styles["host"], () => props.host);
  return (
    <span {...root}>
      <For each={props.state.lines}>
        {(line, index) => (
          <ModuleSettingsLine
            {...line.lineType}
            host={{
              class: [styles["line"], { [styles["first"] ?? ""]: index() === 0, [styles["last"] ?? ""]: index() === props.state.lines.length - 1 }],
            }}
          >
            <For each={line.settings}>
              {(button) => (
                <Show when={button} fallback={<span />}>
                  {(present) => <Button state={present()} />}
                </Show>
              )}
            </For>
          </ModuleSettingsLine>
        )}
      </For>
    </span>
  );
}
