export type ModuleKind =
    | "cover"
    | "resource-cover"
    | "flashcards"
    | "matching"
    | "memory"
    | "poster"
    | "tapping-board"
    | "tracing"
    | "video"
    | "embed"
    | "card-quiz"
    | "drag-drop"
    | "find-answer"
    | "word-puzzles";

export const moduleKinds: Array<ModuleKind> = [
    "cover",
    "resource-cover",
    "flashcards",
    "matching",
    "memory",
    "poster",
    "tapping-board",
    "tracing",
    "video",
    "embed",
    "card-quiz",
    "drag-drop",
    "find-answer",
    "word-puzzles",
];

//TODO - move these to JSON

export const STR_MODULE_DISPLAY_NAME: { [key in ModuleKind]: string } = {
    cover: "Cover",
    "resource-cover": "Cover",
    flashcards: "Flashcards",
    matching: "Matching",
    memory: "Memory Game",
    poster: "Talking Poster",
    "tapping-board": "Listen & Learn",
    tracing: "Tracing",
    video: "Video Player",
    embed: "Embed It",
    "card-quiz": "Multiple Choice",
    "drag-drop": "Drag & Drop",
    "find-answer": "Answer This",
    "word-puzzles": "Word Puzzles",
};

export const STR_MODULE_CHOOSE_HEADER: { [key in ModuleKind]: string } = {
    cover: "", //not used
    "resource-cover": "",
    flashcards: "Create a set of Flashcards",
    matching: "Create a Matching Game",
    memory: "Create a Memory Game",
    "card-quiz": "Create a Multiple Choice activity",
    "tapping-board": "Create a Listen & Learn activity",
    poster: "Create a Talking Poster",
    "drag-drop": "Create a Drag & Drop activity",
    tracing: "Create a Tracing activity",
    video: "Create a Video activity",
    embed: "Create an Embed activity",
    "find-answer": "Create an Answer This activity",
    "word-puzzles": "Create a Word Puzzle",
};

export type AssetType = "jig" | "playlist" | "course";

export const STR_ASSET_TYPE: { [key in AssetType]: string } = {
    jig: "jig",
    playlist: "playlist",
    course: "course"
};

export type JigFocus = "modules" | "resources";

/**
 * The icon to show while a module's own picker/sidebar icons are not on the CDN yet: Word
 * Puzzles uses Answer This's icons until its own are uploaded (WORD PUZZLES: remove once the
 * `entry/jig/modules/{large,small}/word-puzzles*.svg` icons are on the CDN).
 */
export function moduleIconFallback(path: string): string | null {
    return path.includes("/word-puzzles")
        ? path.replace("/word-puzzles", "/find-answer")
        : null;
}
