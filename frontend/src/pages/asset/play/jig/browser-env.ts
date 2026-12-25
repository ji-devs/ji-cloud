// The page's own JigPlayerEnv. Consumers: jig-player. Cases: none of its own, it only names the page's services.
import { finishedJig, viewedJig } from "../../../../lib/algolia-events";
import { event as trackEvent } from "../../../../lib/analytics";
import { api } from "../../../../lib/api";
import { createAsyncLoader } from "../../../../lib/async-loader";
import { audioMixer } from "../../../../lib/audio/index";
import { dialogPlay, dialogPremium } from "../../../../ui/paywall-dialog/paywall-dialog";
import type { JigPlayerEnv } from "./env";

export const browserEnv: JigPlayerEnv = {
  api,
  createLoader: createAsyncLoader,
  mixer: audioMixer,
  viewedJig,
  finishedJig,
  trackEvent,
  dialogPlay,
  dialogPremium,
};
