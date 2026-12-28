// Plays a JIG that a student made (frontend/apps/crates/components/src/kidzone/student_jig.rs:173-189).
// Consumers: pages/kids, pages/classroom/kidzones. Cases: kidzone.test.tsx.
import type { JSX } from "@solidjs/web";
import type { JigId } from "../../contract/index";
import { defaultJigPlayerOptions } from "../../lib/asset";
import { PlayerPopup } from "../player-popup/player-popup";

export interface StudentJigPlayerProps {
  /** Read once, as the URL. */
  id: JigId;
  /** The player's address, which comes from the server and has a pass in it. */
  playUrl: string;
  onClose: () => void;
}

export function StudentJigPlayer(props: StudentJigPlayerProps): JSX.Element {
  // is_student keeps the "Preview mode" banner away, although the JIG is a draft.
  const playerOptions = { Jig: { ...defaultJigPlayerOptions("Draft"), is_student: true } };
  return <PlayerPopup assetId={{ jigId: props.id }} signedUrl={props.playUrl} playerOptions={playerOptions} onClose={() => props.onClose()} />;
}
