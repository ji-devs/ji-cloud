// The popup for a person without an account who has used up the free plays
// (elements/src/entry/asset/play/jig/login-before-play.ts). Consumers: login-dialog.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../../../lib/listen";
import { currentPage, rememberPage } from "../../../../lib/return-page";
import { routeToString } from "../../../../lib/routes";
import { ButtonRect } from "../../../../ui/button-rect/button-rect";
import { FaIcon } from "../../../../ui/fa-icon/fa-icon";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import { ImgUi } from "../../../../ui/img-ui/img-ui";
import styles from "./home-login-before-play.module.css";

export const STR_CREATE_ACCOUNT = "Create a FREE Jigzi account!";
export const STR_SIGNUP = "Sign up";
export const STR_ALREADY_HAVE_ACCOUNT = "Already have an account?";
export const STR_LOGIN = "Log in";
export const STR_WHAT_ARE_YOU_WAITING = "What are you waiting for?";
export const STR_HUGE_LIBRARY = "A huge library of interactive educational activities";
export const STR_CREATE_SIMPLY = "Create your own JIGs quickly and simply";
export const STR_SHARE_TO_GOOGLE_CLASSROOM = "Easily share through Google classroom";

export interface HomeLoginBeforePlayProps {
  /** data-slot "close". */
  close?: JSX.Element;
  host?: HostProps | undefined;
}

export function HomeLoginBeforePlay(props: HomeLoginBeforePlayProps): JSX.Element {
  const root = hostAttrs("HomeLoginBeforePlay", styles["host"], () => props.host);
  const reason = (text: string): JSX.Element => (
    <li class={styles["item"]}>
      <FaIcon icon="fa-solid fa-check" />
      {text}
    </li>
  );
  return (
    <span {...root}>
      <div class={styles["whiteSection"]}>
        <h1 class={styles["heading"]}>{STR_CREATE_ACCOUNT}</h1>
        <div class={styles["divider"]} />
        <div class={styles["actions"]}>
          <ButtonRect href="/user/register" host={{ ref: onCapture("click", () => rememberPage()) }}>{STR_SIGNUP}</ButtonRect>
          <p>
            {STR_ALREADY_HAVE_ACCOUNT}{" "}
            <ButtonRect kind="text" href={routeToString({ User: { Login: { redirect: currentPage(), basic_tried_oauth: false } } })}>
              {STR_LOGIN}
            </ButtonRect>
          </p>
        </div>
      </div>
      <div class={styles["blueSection"]}>
        <ImgUi path="entry/home/search-results/jigglings.webp" host={{ class: styles["image"] }} />
        <h4>{STR_WHAT_ARE_YOU_WAITING}</h4>
        <ul class={styles["list"]}>
          {reason(STR_HUGE_LIBRARY)}
          {reason(STR_CREATE_SIMPLY)}
          {reason(STR_SHARE_TO_GOOGLE_CLASSROOM)}
        </ul>
      </div>
      {props.close}
    </span>
  );
}
