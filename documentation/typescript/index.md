# Jigzi TypeScript reference

Made from the comments in [`frontend/src`](https://github.com/ji-devs/ji-cloud/tree/sandbox/frontend/src) at every push to `sandbox`. For guides, see the [Developer Book](https://ji-devs.github.io/ji-cloud/book/).

| Module | What is in it |
|---|---|
| {@link "contract/wire/iframe"} | The messages that our windows send each other: the JIG player, the module players, the editors and the popup. Start here for `postMessage`. |
| {@link "contract/wire/audio-mixer"} | The messages about sound. |
| {@link "lib/iframe"} | The functions that send and receive those messages. |
| {@link "contract/generated/types"} | The types of the API, made from the Rust code. |
| {@link "contract/wire/wasm-form"} | How an API type looks inside a message. |
| {@link "contract/wire/serde-wasm-bindgen"} | The schemas that check a message when it's read. |
| {@link "contract/wire/ji-message"} | The messages between a Custom Activity and the player. |

How to use the last ones in a Custom Activity is in the [Developer Book](https://ji-devs.github.io/ji-cloud/book/frontend/messages/#custom-activities).
