// Whether a file's type is one an `accept` list names (components/src/file_input/actions.rs:44-64).
// Consumers: ui/file-input. Cases: file-input.test.tsx.

/**
 * Legacy behavior: components/src/file_input/actions.rs:51-64 (PB-Q-_shared-chrome-47): each entry is used as an
 * unanchored regular expression with only `*` replaced, so "image/*" accepts any type that contains "image/", an empty
 * list accepts everything, and a file without a type fails every other list.
 */
export function validateAccepts(accepts: string, mime: string): boolean {
  return accepts.split(",").some((accept) => new RegExp(accept.trim().replaceAll("*", ".*")).test(mime));
}
