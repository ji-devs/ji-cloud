// The stars of the AI Creator (elements/src/entry/asset/ai-creator/styles.ts, sparkle). Consumers: its home
// button, the studio and pages/asset/edit/ai-creator. Cases: ai-creator.test.tsx.
import type { JSX } from "@solidjs/web";

export function Sparkle(): JSX.Element {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" width="20" height="20">
      <path
        fill="currentColor"
        d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9L12 2zm6.5 11l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9.9-2.6z"
      />
    </svg>
  );
}
