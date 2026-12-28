// The admin page "Custom Activities": the Safety Prompt, which tells the AI how to judge an uploaded folder, the
// spending of the day, and the folders with what the check said.
//
// Consumers: pages/admin/router. Cases: custom-activities.test.tsx.
import type { JSX } from "@solidjs/web";
import page from "../search-settings/search-settings.module.css";
import styles from "./custom-activities.module.css";
import { DailyLimits } from "./daily-limits";
import { Packages } from "./packages";
import { SafetyPrompt } from "./safety-prompt";

const STR_TITLE = "Custom Activities";
const STR_INTRO = "Creators can upload a folder with an activity of their own. Each folder is tested and then judged by an AI. It can be played only if it passes.";

export function CustomActivitiesPage(): JSX.Element {
  return (
    <div data-component="CustomActivitiesPage">
      <div class={[page["main"], styles["main"]]}>
        <h1 class={page["title"]}>{STR_TITLE}</h1>
        <p class={page["text"]}>{STR_INTRO}</p>
        <SafetyPrompt />
        <DailyLimits />
        <Packages />
      </div>
    </div>
  );
}
