// YouTube links (components/src/stickers/embed/types/youtube.rs); how the id is found is in lib/youtube.
//
// Consumers: embed.tsx, embed-raw.tsx, the design group's embed step, the Legacy player.
// Cases: types.test.ts (the Rust file's own test list).
import { findYoutubeId, isYoutubeId } from "../../../../../lib/youtube";
import { urlParser } from "./url";

export const YOUTUBE_URL = urlParser(findYoutubeId, isYoutubeId, "Not a valid YouTube url");
