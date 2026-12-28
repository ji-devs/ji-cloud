// gap!: an empty square between two lines (frontend/apps/crates/utils/src/quick_elements.rs:55-67).
// Consumers: school-end, subscribe1.
import type { JSX } from "@solidjs/web";

export function Gap(props: { /** In pixels, both ways. */ readonly size: number }): JSX.Element {
  return <div style={{ height: `${props.size}px`, width: `${props.size}px` }} />;
}
