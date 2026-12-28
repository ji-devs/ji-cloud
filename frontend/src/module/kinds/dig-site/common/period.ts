// The line under the name of a period: where the dig is, and when it was.
//
// Consumers: ../edit/base/main/period-choice.tsx, ../play/view. Cases: ../edit/editor.test.tsx, ../play/player.test.tsx.
import type { DigSitePeriod } from "../../../../contract/index";

export const placeOf = ({ location, dates }: DigSitePeriod): string => [location, dates].filter((text) => text.trim() !== "").join(" · ");
