// The ready-made sets that a teacher starts from: a period and ten artifacts, each with a text and a 3D model.
//
// The ids never change: saved digs have them, and the editor finds the original of an artifact by its id. A set that is
// changed here changes nothing in the digs that were made from it.
// The writing on the clay seal, the pottery letter and the scrolls is drawn, not real text.
// Consumers: ../edit/base/state.ts and its main and sidebar. Cases: starter-sets.test.ts.
import type { DigSiteArtifact, DigSitePeriod, DigSiteStarter } from "../../../../contract/index";
import { MODELS, type ModelName } from "./models";

export interface ArtifactSet {
  readonly period: DigSitePeriod;
  readonly artifacts: readonly DigSiteArtifact[];
}

interface StarterArtifact {
  readonly id: string;
  readonly model: ModelName;
  readonly name: string;
  readonly info: string;
}

interface StarterSet {
  readonly period: DigSitePeriod;
  readonly artifacts: readonly StarterArtifact[];
}

const SETS: Readonly<Record<Exclude<DigSiteStarter, "Own">, StarterSet>> = {
  SecondTemple: {
    period: { name: "Second Temple period", dates: "516 BCE to 70 CE", location: "Jerusalem and the Judean Desert", landscape: "JerusalemUnderground" },
    artifacts: [
      {
        id: "d508662c-26dc-40eb-93b9-a1f0cd154167",
        model: "coin",
        name: "Bronze anchor coin",
        info: "This small bronze coin shows a ship's anchor. King Alexander Yannai, one of the Hasmonean kings, made coins like it about 2,100 years ago. People used them to buy everyday things in the market.",
      },
      {
        id: "30438a5d-604f-403d-a649-8f22d6d21ed8",
        model: "cup",
        name: "Stone cup",
        info: "This cup was carved from soft, chalky stone. Many Jewish families chose stone cups and bowls because, under Jewish law, stone does not become ritually impure the way clay does.",
      },
      {
        id: "d67ebcbd-43c5-4102-8029-20f8b6f3cd32",
        model: "lamp2",
        name: "Oil lamp",
        info: "A lamp like this lit homes in the time of King Herod. Olive oil went in the middle and a wick stuck out of the spout. It is small enough to hold in one hand.",
      },
      {
        id: "6f2e1284-e4d9-479b-b2ad-260ed559a4c3",
        model: "bottle",
        name: "Glass bottle",
        info: "People learned to blow glass about 2,000 years ago. Before that, glass was slow and expensive to make. Little bottles like this held perfume or oil.",
      },
      {
        id: "3c167bc2-e42c-4098-9c6e-75fbe47a4e2c",
        model: "qumran",
        name: "Scroll jar",
        info: "Tall clay jars like this were found in caves near Qumran, beside the Dead Sea. Some of them had ancient scrolls inside, kept safe in the dry desert air.",
      },
      {
        id: "be90e607-577a-496e-9220-403637a09a73",
        model: "scroll",
        name: "Piece of a scroll",
        info: "This is a piece of parchment, which is made from animal skin. The Dead Sea Scrolls include the oldest known copies of many books of the Tanach. The first ones were found in 1947.",
      },
      {
        id: "7727acd2-5ae2-4eff-bef3-f509845b19c4",
        model: "bell",
        name: "Tiny golden bell",
        info: "A tiny golden bell was found in Jerusalem in 2011, in a drain under an ancient street. The Torah says that golden bells hung from the robe of the Kohen Gadol. Nobody knows for sure who wore this one.",
      },
      {
        id: "f7bed5de-f477-496d-b363-05d5294e720d",
        model: "sandal",
        name: "Leather sandal",
        info: "Sandals like this were found at Masada, a fortress in the desert. Leather usually rots away, but the desert is so dry that the sandals lasted almost 2,000 years.",
      },
      {
        id: "ccda7782-c361-4566-9a16-41067df31f73",
        model: "tefillin",
        name: "Tefillin case",
        info: "Very small leather tefillin cases were found in the caves near Qumran. They show us that Jews were wearing tefillin about 2,000 years ago.",
      },
      {
        id: "311165b9-31dd-46a5-aa3b-1da82411a8b9",
        model: "stone",
        name: "Trumpeting stone",
        info: "This heavy stone was found at the foot of the Temple Mount. Its Hebrew writing says it belongs to the place of trumpeting. A trumpet may have been blown there to announce that Shabbat was coming.",
      },
    ],
  },
  FirstTemple: {
    period: { name: "First Temple period", dates: "About 1000 to 586 BCE", location: "Jerusalem and Judah", landscape: "JerusalemUnderground" },
    artifacts: [
      {
        id: "c0152478-777e-435b-b4c8-07aa351fd827",
        model: "jar",
        name: "King's storage jar",
        info: "Jars like this held wine or oil. The handles were stamped with the Hebrew word \"lamelech\", which means \"belonging to the king\". They were used in the days of King Hezekiah, about 2,700 years ago.",
      },
      {
        id: "e2afedf4-9c40-4275-b76f-5070fc4885a0",
        model: "seal",
        name: "Clay seal",
        info: "People tied up a letter with string, pressed a lump of clay on the knot and stamped it with a seal. The letter crumbled away long ago, but the clay still shows the owner's name.",
      },
      {
        id: "d0d70c09-84ce-4abd-9ac3-df18c25d8809",
        model: "lamp1",
        name: "Oil lamp",
        info: "This lamp is a clay saucer with one edge pinched to hold the wick. People filled it with olive oil. A lamp like this could light a small room.",
      },
      {
        id: "06416b8f-9dc1-4a13-b0be-ef34635c4b7d",
        model: "weight",
        name: "Shekel weight",
        info: "Before there were coins, people weighed silver to pay for things. This little stone dome weighed one shekel, about 11 grams. The sign on top shows how much it weighs.",
      },
      {
        id: "dcccc790-5e7c-4b11-9b04-8ddefcd4cea7",
        model: "silver",
        name: "Silver scroll",
        info: "Two tiny rolled-up silver scrolls were found in Jerusalem in 1979. Inside are words from the Priestly Blessing, which we still say today. They are about 2,600 years old.",
      },
      {
        id: "78062732-dc7f-4867-ae10-5b34d4ba20c9",
        model: "sherd",
        name: "Letter on pottery",
        info: "Paper had not been invented, so people wrote notes in ink on broken pottery. Letters like this were found at Lachish. They were written by soldiers just before the Babylonians came.",
      },
      {
        id: "0ce2c092-d0b2-418d-918e-3703a8f79adb",
        model: "arrow",
        name: "Iron arrowhead",
        info: "Arrowheads like this were found in Jerusalem in a layer of ash. They come from the battle in 586 BCE, when the Babylonians destroyed the city and the First Temple.",
      },
      {
        id: "efbedf0c-dc6f-4106-bfb6-a770dcb93e1d",
        model: "altar",
        name: "Altar with horns",
        info: "Stone altars from this time have a \"horn\" at each corner. The Torah describes an altar with four horns too. The stones of a large one were found at Beersheba.",
      },
      {
        id: "1526a6a7-6e3d-446c-9f39-c5d46e37c634",
        model: "loom",
        name: "Loom weight",
        info: "This ball of clay has a hole through the middle. Weavers hung balls like it from the threads on a loom to keep them straight while making cloth.",
      },
      {
        id: "0c26a270-e075-4e81-a5e2-4f77ff25c7dd",
        model: "capital",
        name: "Carved stone capital",
        info: "This stone sat at the top of a pillar in an important building. Its curls look like the leaves of a palm tree. You can see the same design on Israel's five-shekel coin.",
      },
    ],
  },
  AncientEgypt: {
    period: { name: "Ancient Egypt", dates: "About 3100 to 30 BCE", location: "The Nile valley", landscape: "Desert" },
    artifacts: [
      {
        id: "64737056-1784-4889-be08-13ba83727d99",
        model: "scarab",
        name: "Scarab",
        info: "A scarab is a beetle. Egyptians saw beetles as a sign of new life, so they wore scarab charms for luck. Many have a name carved underneath and were used as a stamp.",
      },
      {
        id: "9b012ca7-d40d-49ee-826e-d2242ffa0825",
        model: "papyrus",
        name: "Papyrus scroll",
        info: "Egyptians made sheets for writing from papyrus, a tall plant that grows beside the Nile. They pressed strips of the stem together and dried them in the sun.",
      },
      {
        id: "de0799c3-4af3-4a7e-8871-994976a5736c",
        model: "mirror",
        name: "Bronze mirror",
        info: "This mirror has no glass. The metal was polished until you could see your face in it. The round shape may have reminded people of the sun.",
      },
      {
        id: "5bcd79e2-4951-4f87-a7ff-d09e5da2ff42",
        model: "senet",
        name: "Senet game",
        info: "Senet is one of the oldest board games in the world. Players threw sticks to see how far to move. Senet boards were even placed in tombs.",
      },
      {
        id: "f05fc7b7-1c26-41ff-86ea-d962c450dc19",
        model: "ankh",
        name: "Ankh",
        info: "The ankh is the Egyptian sign for \"life\". In paintings, gods and kings often hold one in their hand.",
      },
      {
        id: "e200dbaa-be7c-405e-90b8-0994de937dc9",
        model: "shabti",
        name: "Shabti figure",
        info: "A shabti is a small figure that was placed in a tomb. Egyptians believed it would wake up and do the farm work for its owner in the next life.",
      },
      {
        id: "faed8a25-6f12-4057-8f02-ac2eaf6fc29d",
        model: "beads",
        name: "Bead necklace",
        info: "These beads are made of faience, a shiny blue-green material made from crushed sand. Both men and women in Egypt wore necklaces.",
      },
      {
        id: "b0e92f07-8093-4190-95c5-7c4d5a4c1d3a",
        model: "brick",
        name: "Mud brick",
        info: "Most Egyptian houses were built from bricks of mud mixed with straw and dried in the sun. The Torah tells how the Israelites had to make bricks like these for Pharaoh.",
      },
      {
        id: "8f608f60-9ce9-4ace-b8d5-25bdb4b338ab",
        model: "kohl",
        name: "Kohl pot",
        info: "Kohl was dark eye paint. Men, women and children wore it. It looked good and may also have protected their eyes from the bright sun.",
      },
      {
        id: "369574b9-ebbc-4cf6-bf0b-14ba8cf40e59",
        model: "palette",
        name: "Scribe's palette",
        info: "A scribe was a person whose job was writing. This wooden case held reed pens and cakes of black and red ink. Learning to be a scribe took years.",
      },
    ],
  },
};

/** How many artifacts a teacher's own set starts with. */
const OWN_SIZE = 4;

const wholeArtifact = ({ id, model, name, info }: StarterArtifact): DigSiteArtifact => ({ id, name, info, model, image: null, audio: null });

const ORIGINALS: ReadonlyMap<string, DigSiteArtifact> = new Map(Object.values(SETS).flatMap(({ artifacts }) => artifacts.map((artifact) => [artifact.id, wholeArtifact(artifact)])));

/** An artifact of a ready-made set as it was; undefined for one that the teacher added. */
export const originalOf = (id: string): DigSiteArtifact | undefined => ORIGINALS.get(id);

/** An artifact to fill in, with another model than those before it. */
export function newArtifact(before: readonly DigSiteArtifact[]): DigSiteArtifact {
  const used = new Set(before.map(({ model }) => model));
  const model = MODELS.find(({ name }) => !used.has(name))?.name ?? MODELS[0].name;
  return { id: crypto.randomUUID(), name: "", info: "", model, image: null, audio: null };
}

function ownSet(): ArtifactSet {
  const artifacts: DigSiteArtifact[] = [];
  while (artifacts.length < OWN_SIZE) artifacts.push(newArtifact(artifacts));
  return { period: { name: "", dates: "", location: "", landscape: "JerusalemUnderground" }, artifacts };
}

/** What a dig has when the teacher chooses `starter`. */
export function setOf(starter: DigSiteStarter): ArtifactSet {
  if (starter === "Own") return ownSet();
  const { period, artifacts } = SETS[starter];
  return { period, artifacts: artifacts.map(wholeArtifact) };
}

const isSamePeriod = (a: DigSitePeriod, b: DigSitePeriod): boolean => a.name === b.name && a.dates === b.dates && a.location === b.location && a.landscape === b.landscape;

/** Whether the artifact is as the ready-made set has it, or still empty if the teacher added it. */
export function isUntouched({ id, name, info, model, image, audio }: DigSiteArtifact): boolean {
  const original = originalOf(id);
  if (image !== null || audio !== null) return false;
  return original === undefined ? name === "" && info === "" : name === original.name && info === original.info && model === original.model;
}

/** Whether another set would take away something that the teacher did. */
export function hasTeachersWork(starter: DigSiteStarter, { period, artifacts }: ArtifactSet): boolean {
  const start = setOf(starter);
  return !isSamePeriod(period, start.period) || !artifacts.every(isUntouched) || (starter !== "Own" && artifacts.length !== start.artifacts.length);
}
