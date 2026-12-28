// The first step of the design editors: nothing but the sidebar it is in.
//
// Owns: entry/module/<kind>/edit/src/base/sidebar/step_1/state.rs, the same in every design kind.
// Consumers: ./step-1.tsx, kinds/<kind>/edit/base/sidebar/step-1 of the kinds with their own first step.

export interface Step1State<Sidebar> {
  readonly sidebar: Sidebar;
}

export function createStep1<Sidebar>(sidebar: Sidebar): Step1State<Sidebar> {
  return { sidebar };
}
