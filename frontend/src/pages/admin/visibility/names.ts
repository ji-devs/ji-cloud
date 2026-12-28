// What the page calls each thing that can be hidden, and what hiding it does. Consumer: visibility.tsx.
import type { SiteFeature } from "../../../contract/index";

export interface FeatureText {
  readonly name: string;
  readonly about: string;
}

export const STR_FEATURES: Readonly<Record<SiteFeature, FeatureText>> = {
  aiCreator: { name: "AI Creator", about: "Making a whole JIG with AI. If a JIG is being made when you hide it, it still gets finished." },
  aiImages: { name: "AI pictures", about: "“Generate an image” in the image picker." },
  aiWordSuggestions: { name: "AI word suggestions", about: "Suggested words and clues in Word Puzzles, and things to say in Say It." },
  aiApps: { name: "Connected AI apps", about: "Letting an AI app, such as Claude, make JIGs in a teacher’s account. Hiding it also pauses the apps that are connected now." },
  classMate: { name: "ClassMate for every teacher", about: "Classes, KidZone and student logins. When it’s hidden, only teachers with early access have it. You give that to a teacher on the Users page." },
  kidsCreate: { name: "Students making JIGs", about: "When it’s hidden, students in KidZone still play, and can change the JIGs they’ve made." },
};
