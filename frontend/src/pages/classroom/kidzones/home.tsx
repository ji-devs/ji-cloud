// ClassMate's home: the three tiles (frontend/apps/crates/entry/classroom/src/kidzones/dom.rs:88-152).
//
// Consumers: kidzones. Cases: kidzones.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import type { Route } from "../../../contract/index";
import { routeToString } from "../../../lib/routes";
import { characterUrl } from "../../../ui/kidzone/art";
import styles from "./kidzones.module.css";
import { Icon } from "./parts/icon";

const STR_TITLE = "ClassMate";
const STR_WELCOME = "Welcome to your one stop class management tool!";
const STR_KIDZONES = "KidZones";
const STR_KIDZONES_TEXT = "Your KidZones are virtual creativity labs for your students to create their own JIGs.";
const STR_SCORES = "Scores";
const STR_SCORES_TEXT = "When you share a JIG with a code, you can find and manage scores here.";
const STR_LIBRARY = "My likes";
const STR_LIBRARY_TEXT = "Your favorite JIGs and assets are here, so you can find them when you need them.";

const CHARACTERS = [0, 2, 4, 1];

export function Home(): JSX.Element {
  return (
    <div class={styles["home"]}>
      <h1>{STR_TITLE}</h1>
      <p class={styles["welcome"]}>{STR_WELCOME}</p>
      <div class={styles["tiles"]}>
        <Tile
          route={{ Classroom: "Classes" }}
          title={STR_KIDZONES}
          text={STR_KIDZONES_TEXT}
          picture={
            <span class={[styles["picture"], styles["characters"]]}>
              <For each={CHARACTERS}>{(character) => <img alt="" src={characterUrl(character)} />}</For>
            </span>
          }
        />
        <Tile
          route={{ Classroom: { Codes: "Jigs" } }}
          title={STR_SCORES}
          text={STR_SCORES_TEXT}
          picture={
            <span class={styles["picture"]}>
              <Icon name="fa-solid fa-chart-simple" />
            </span>
          }
        />
        <Tile
          route={{ User: "Likes" }}
          title={STR_LIBRARY}
          text={STR_LIBRARY_TEXT}
          picture={
            <span class={styles["picture"]}>
              <Icon name="fa-solid fa-heart" />
            </span>
          }
        />
      </div>
    </div>
  );
}

function Tile(props: { route: Route; title: string; text: string; picture: JSX.Element }): JSX.Element {
  return (
    <div>
      {/* A plain link, because My likes is in another app. */}
      <a class={styles["tile"]} href={routeToString(props.route)}>
        {props.picture}
        <span class={styles["button"]}>{props.title}</span>
      </a>
      <p>{props.text}</p>
    </div>
  );
}
