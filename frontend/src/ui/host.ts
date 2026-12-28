// The root element of a component that stands for one former shadow host, and what its callers may set on it.
//
// Owns: HostProps (the one `host` prop such a component takes) and hostAttrs (the only way it is applied).
// Consumers: every component of ui/, module/ and pages/ with a `host` prop.
// The rules are in documentation/docs/frontend/components.md, "Component rules".
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";

type RootAttributes = JSX.HTMLAttributes<HTMLSpanElement>;

/**
 * What a caller sets on a component's root: class, style, attributes and native listeners. The keys are fixed when
 * the component is created; class, style and attribute values may be reactive, `ref` and `on*` are read once.
 * `ref` may be an array, run in its order (several Rust `.event` listeners of lib/listen's onCapture); it runs before
 * the component's own ref, as the caller's listeners were attached before the element's connectedCallback ran.
 */
export type HostProps = Omit<RootAttributes, "children"> & {
  readonly [data: `data-${string}`]: string | number | boolean | undefined;
};

function isListener(key: string): boolean {
  return /^on[A-Z]/.test(key);
}

/**
 * The attributes of a component's root `<span>`: the component's own host class merged with the caller's, the
 * component's name in data-component, and the caller's other host props.
 * @param component the component's name (ButtonRect); CSS and closest() name a component by it
 * @param hostClass the `host` class of the component's CSS module
 * @param host reads the component's `host` prop
 */
export function hostAttrs(component: string, hostClass: string | undefined, host: () => HostProps | undefined): RootAttributes {
  const initial: HostProps = untrack(host) ?? {};
  const attrs: RootAttributes = {};
  Reflect.set(attrs, "data-component", component);
  Object.defineProperty(attrs, "class", { enumerable: true, get: () => [hostClass, host()?.class] });
  for (const key of Object.keys(initial)) {
    if (key === "class") continue;
    if (key === "ref" || isListener(key)) Reflect.set(attrs, key, Reflect.get(initial, key));
    else Object.defineProperty(attrs, key, { enumerable: true, get: () => Reflect.get(host() ?? {}, key) });
  }
  return attrs;
}
