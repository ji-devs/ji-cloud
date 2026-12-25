// The image tags of the image library (components/src/image/tag.rs): the numbers the search sends as tag indexes and
// the names the admin pages show. External contract: the numbers are the backend's image_tag indexes.
//
// Consumers: image search (background and overlay tags), the per-kind tag priorities, the admin image pages.
// Cases: tag.test.ts.

export const ImageTag = {
  BackgroundLayer1: 0,
  BackgroundLayer2: 1,
  Ispy: 2,
  MultipleChoice: 3,
  DragAndDrop: 4,
  Video: 5,
  NavigationButton: 6,
  Table: 7,
  Map: 8,
  Boards: 9,
  Timeline: 10,
  Book: 11,
  Printables: 12,
  PhotoAlbum: 13,
  Music: 14,
  Comix: 15,
  Wardrobe: 16,
  Stage: 17,
} as const;
export type ImageTag = (typeof ImageTag)[keyof typeof ImageTag];

const STR_DISPLAY_NAMES: Record<ImageTag, string> = {
  [ImageTag.BackgroundLayer1]: "Background Layer 1",
  [ImageTag.BackgroundLayer2]: 'Background Layer 2 (a.k.a. "Overlay")',
  [ImageTag.Ispy]: "I Spy",
  [ImageTag.MultipleChoice]: "Multiple Choice",
  [ImageTag.DragAndDrop]: "Drag & Drop",
  [ImageTag.Video]: "Video",
  [ImageTag.NavigationButton]: "Navigation Button",
  [ImageTag.Table]: "Table",
  [ImageTag.Map]: "Map",
  [ImageTag.Boards]: "Boards",
  [ImageTag.Timeline]: "Timeline",
  [ImageTag.Book]: "Book",
  [ImageTag.Printables]: "Printables",
  [ImageTag.PhotoAlbum]: "Photo Album",
  [ImageTag.Music]: "Music",
  [ImageTag.Comix]: "Comix",
  [ImageTag.Wardrobe]: "Wardrobe",
  [ImageTag.Stage]: "Stage",
};

/** EnumIter: every tag in declaration order. */
export const IMAGE_TAGS: readonly ImageTag[] = Object.values(ImageTag);

export function imageTagDisplayName(tag: ImageTag): string {
  return STR_DISPLAY_NAMES[tag];
}

/** TryFrom<i16>: undefined for a number that is no tag. */
export function imageTagFromIndex(value: number): ImageTag | undefined {
  return IMAGE_TAGS.find((tag) => tag === value);
}
