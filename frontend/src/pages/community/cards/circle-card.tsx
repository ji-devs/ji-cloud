// The card of one circle, a link to its page (frontend/apps/crates/entry/community/src/circle_card).
//
// Consumers: the circles list, landing, search and member pages. Cases: cards.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { Circle, CircleId, Route } from "../../../contract/index";
import { api } from "../../../lib/api";
import { createMutable } from "../../../lib/mutable";
import { goTo, routeToString } from "../../../lib/routes";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { FaIcon } from "../../../ui/fa-icon/fa-icon";
import { ImgJi } from "../../../ui/img-ji/img-ji";
import { ImgUi } from "../../../ui/img-ui/img-ui";
import { sayFailed } from "../request-failed";
import styles from "./circle-card.module.css";

const STR_MEMBER = "Member";
const STR_JOIN = "Join";

export interface CircleCardProps {
  /** Read once: a card shows one circle for its lifetime. */
  circle: Circle;
}

/** Whether it worked. The label changes before the answer, and back after an error. */
async function sendJoin(circleId: CircleId, join: boolean): Promise<boolean> {
  const { ok } = await api.withAuth(join ? "circle.JoinCircle" : "circle.LeaveCircle", { circle_id: circleId });
  if (!ok) sayFailed();
  return ok;
}

export function CircleCard(props: CircleCardProps): JSX.Element {
  const { circle } = props;
  const joined = createMutable(circle.joined);
  const route: Route = { Community: { Circles: { Circle: circle.id } } };
  const setJoined = (event: Event, join: boolean): void => {
    event.preventDefault();
    event.stopPropagation();
    joined.set(join);
    void sendJoin(circle.id, join).then((isDone) => {
      if (!isDone) joined.set(!join);
    });
  };
  return (
    <div data-component="CircleCard">
      <a
        class={styles["link"]}
        href={routeToString(route)}
        onClick={(event) => {
          event.preventDefault();
          goTo(route);
        }}
      >
        <div class={styles["logo"]}>
          <ImgJi lib="user" id={circle.image} host={{ class: styles["logoImage"] }} />
        </div>
        {/* Legacy behavior: green for every circle, joined or not (circle_card/dom.rs:36-39, PB-Q-community-13). */}
        <div class={styles["colorIndicator"]} />
        <div class={styles["main"]}>
          <p class={styles["name"]} title={circle.displayName}>
            {circle.displayName}
          </p>
          <hr class={styles["line"]} />
          <div class={styles["bottomLine"]}>
            {/* Legacy behavior: joining does not change the number (circle_card/dom.rs:55, PB-Q-community-12). */}
            <div class={styles["memberCount"]}>
              <ImgUi path="entry/community/circle-icon.svg" />
              {String(circle.memberCount)}
            </div>
            {/* Legacy behavior: the circle's creator can leave it here (circle_card/dom.rs:57-89, PB-Q-community-14). */}
            <Show
              when={joined.signal()}
              fallback={
                <ButtonRect kind="outline" color="grey" host={{ onClick: (event) => setJoined(event, true) }}>
                  {STR_JOIN}
                </ButtonRect>
              }
            >
              <ButtonRect kind="outline" color="green" host={{ onClick: (event) => setJoined(event, false) }}>
                <FaIcon icon="fa-regular fa-check" />
                {STR_MEMBER}
              </ButtonRect>
            </Show>
          </div>
        </div>
      </a>
    </div>
  );
}
