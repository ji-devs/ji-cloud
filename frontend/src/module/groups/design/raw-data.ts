// The saved data of the design kinds whose content has the design base (all but Drag & Drop).
//
// Owns: the type only. Consumers: edit/kind, play/kind.
import type { DesignBaseContent } from "../../../contract/index";

export interface DesignRawData {
  content: { base: DesignBaseContent } | null;
}
