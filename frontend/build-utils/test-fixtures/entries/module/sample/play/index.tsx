// Build-test fixture (not a product page): an entry with a CSS module, a lazy chunk and a panic.
import { render } from "@solidjs/web";
import { lazy } from "solid-js";
import { panic } from "../../../../../../src/lib/crash";
import styles from "./sample.module.css";

const Later = lazy(() => import("./later"));
const root = document.getElementById("root");
if (root === null) panic("fixture panic");
else render(() => <div class={styles.box}><Later /></div>, root);
