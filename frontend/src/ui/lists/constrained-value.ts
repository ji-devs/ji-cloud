// The value handling that the two list inputs share: every input and change event passes the typed text through
// `constrain`, writes the result back into the control and reports it.
//
// Owns: setValue, onInput and onChange of single-list-input.ts:36-55 and dual-list-input.ts:31-51
// (elements/src/module/_common/edit/widgets/lists). Lit's `live` directive writes the property only when the control
// shows something else, so an unchanged value never moves the caret.
// Consumers: ui/lists/sidebar-widget-single-list-input.tsx, ui/lists/sidebar-widget-dual-list-input.tsx.
// Cases: lists.test.tsx.

/** The detail of custom-input and custom-change. */
export interface ValueDetail {
  value: string;
}

export function constrainControl(
  control: { value: string },
  constrain: ((text: string) => string) | undefined,
): ValueDetail {
  const typed = control.value;
  const value = constrain === undefined ? typed : constrain(typed);
  if (value !== typed) control.value = value;
  return { value };
}
