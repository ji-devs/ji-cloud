// The 3D models that an artifact can have, and the files of a Dig Site on the media host: for each model and each tool a
// 3D file and a picture of it, and for each landscape a panorama and a small picture.
//
// Consumers: ./starter-sets.ts, ./artifact-picture.tsx, ../edit, ../play. Cases: starter-sets.test.ts.
import type { DigSiteLandscape } from "../../../../contract/index";
import { mediaUi } from "../../../../lib/path";

const DIRECTORY = "module/dig-site";

/** The names are those of the files, and are saved in the digs: never rename or remove one. The first is for artifacts whose model is not known. */
export const MODELS = [
  { name: "jar", label: "Jar" },
  { name: "seal", label: "Clay seal" },
  { name: "lamp1", label: "Saucer lamp" },
  { name: "lamp2", label: "Round lamp" },
  { name: "weight", label: "Stone weight" },
  { name: "silver", label: "Silver scroll" },
  { name: "sherd", label: "Pottery letter" },
  { name: "arrow", label: "Arrowhead" },
  { name: "altar", label: "Horned altar" },
  { name: "loom", label: "Loom weight" },
  { name: "capital", label: "Stone capital" },
  { name: "coin", label: "Coin" },
  { name: "cup", label: "Stone cup" },
  { name: "bottle", label: "Glass bottle" },
  { name: "qumran", label: "Lidded jar" },
  { name: "scroll", label: "Parchment" },
  { name: "bell", label: "Golden bell" },
  { name: "sandal", label: "Sandal" },
  { name: "tefillin", label: "Tefillin case" },
  { name: "stone", label: "Inscribed stone" },
  { name: "scarab", label: "Scarab" },
  { name: "papyrus", label: "Papyrus" },
  { name: "mirror", label: "Mirror" },
  { name: "senet", label: "Board game" },
  { name: "ankh", label: "Ankh" },
  { name: "shabti", label: "Figurine" },
  { name: "beads", label: "Necklace" },
  { name: "brick", label: "Mud brick" },
  { name: "kohl", label: "Kohl pot" },
  { name: "palette", label: "Writing palette" },
] as const;

export type ModelName = (typeof MODELS)[number]["name"];

export const TOOLS = ["pick", "shovel", "brush"] as const;
export type Tool = (typeof TOOLS)[number];

/** The model with that name, or the first one: a dig can be from a newer version of Jigzi. */
export const modelNamed = (name: string | null): ModelName => MODELS.find((model) => model.name === name)?.name ?? MODELS[0].name;

export const pictureUrl = (name: ModelName | Tool): string => mediaUi(`${DIRECTORY}/art/${name}.webp`);
export const model3dUrl = (name: ModelName | Tool): string => mediaUi(`${DIRECTORY}/art/${name}.json`);

const SCENE_FILES = { JerusalemUnderground: "tunnel", Desert: "desert", Hills: "hills", Coast: "coast" } as const satisfies Record<DigSiteLandscape, string>;
export type SceneFile = (typeof SCENE_FILES)[DigSiteLandscape];

export const sceneFileOf = (landscape: DigSiteLandscape): SceneFile => SCENE_FILES[landscape];
export const scenePreviewUrl = (landscape: DigSiteLandscape): string => mediaUi(`${DIRECTORY}/scene/${SCENE_FILES[landscape]}_small.jpg`);
export const sceneTextureUrl = (file: string): string => mediaUi(`${DIRECTORY}/scene/${file}.jpg`);
