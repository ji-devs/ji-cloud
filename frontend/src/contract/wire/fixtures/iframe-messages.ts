// Typed mirror of fixtures/iframe-messages.json: frame messages. Written from the golden by the tooling that captured it; the
// tests check that it equals the golden, and tsc checks it against the hand-written types. Do not edit.
import type { MemoryModuleData, MatchingModuleData, FlashcardsModuleData, CardQuizModuleData, PosterModuleData, VideoModuleData, EmbedModuleData, TappingBoardModuleData, DragDropModuleData, CoverModuleData, ResourceCoverModuleData, FindAnswerModuleData, LegacyModuleData, TracingModuleData, WordPuzzlesModuleData } from "../../generated/types";
import type { AssetPlayerToPlayerPopup, EmptyMessage, IframeAction, IframeInit, JigToModulePlayerMessage, ModuleToAssetEditorMessage, ModuleToJigEditorMessage, ModuleToJigPlayerMessage } from "../iframe.ts";
import type { WasmForm } from "../wasm-form.ts";

export const iframeInit = {
  "empty": {
    data: {},
  } satisfies IframeInit<EmptyMessage>,
};

export const moduleToJigPlayer = {
  "video-playback-changed": {
    data: {
      VideoPlaybackChanged: {
        session: "s-1",
        video: "0.123456789",
        playing: true,
      },
    },
  } satisfies IframeAction<ModuleToJigPlayerMessage>,
  "add-points": {
    data: {
      AddPoints: 3,
    },
  } satisfies IframeAction<ModuleToJigPlayerMessage>,
  "start-player-no-timer": {
    data: {
      Start: [
        {
          navigation_handler: "Player",
          timer: undefined,
        },
        "00000000-0000-4000-8000-00000000005a",
      ],
    },
  } satisfies IframeAction<ModuleToJigPlayerMessage>,
  "start-module-timer": {
    data: {
      Start: [
        {
          navigation_handler: "Module",
          timer: 30,
        },
        "00000000-0000-4000-8000-00000000005b",
      ],
    },
  } satisfies IframeAction<ModuleToJigPlayerMessage>,
  "previous": {
    data: "Previous",
  } satisfies IframeAction<ModuleToJigPlayerMessage>,
  "add-code-session-info-matching": {
    data: {
      AddCodeSessionInfo: {
        Matching: {
          stable_module_id: "00000000-0000-4000-8000-00000000005a",
          rounds: [
            new Map([
              [2, {
                failed_tries: 1,
              }],
            ]),
            new Map(),
          ],
        },
      },
    },
  } satisfies IframeAction<ModuleToJigPlayerMessage>,
  "add-code-session-info-card-quiz": {
    data: {
      AddCodeSessionInfo: {
        CardQuiz: {
          stable_module_id: "00000000-0000-4000-8000-00000000005b",
          rounds: [
            {
              card_index: 4,
              failed_tries: 0,
            },
          ],
        },
      },
    },
  } satisfies IframeAction<ModuleToJigPlayerMessage>,
  "add-code-session-info-drag-drop": {
    data: {
      AddCodeSessionInfo: {
        DragDrop: {
          stable_module_id: "00000000-0000-4000-8000-00000000005c",
          items: new Map([
            [7, {
              failed_tries: 2,
            }],
          ]),
        },
      },
    },
  } satisfies IframeAction<ModuleToJigPlayerMessage>,
  "add-code-session-info-find-answer": {
    data: {
      AddCodeSessionInfo: {
        FindAnswer: {
          stable_module_id: "00000000-0000-4000-8000-00000000005d",
          items: [
            {
              failed_tries: 0,
            },
          ],
        },
      },
    },
  } satisfies IframeAction<ModuleToJigPlayerMessage>,
  "add-code-session-info-matching-question-id": {
    data: {
      AddCodeSessionInfo: {
        Matching: {
          stable_module_id: "00000000-0000-4000-8000-00000000005a",
          rounds: [
            new Map([
              [2, {
                failed_tries: 1,
                question_id: "00000000-0000-4000-8000-0000000000b1",
              }],
            ]),
            new Map([
              [3, {
                failed_tries: 0,
              }],
            ]),
          ],
        },
      },
    },
  } satisfies IframeAction<ModuleToJigPlayerMessage>,
  "add-code-session-info-card-quiz-question-id": {
    data: {
      AddCodeSessionInfo: {
        CardQuiz: {
          stable_module_id: "00000000-0000-4000-8000-00000000005b",
          rounds: [
            {
              card_index: 4,
              failed_tries: 0,
              question_id: "00000000-0000-4000-8000-0000000000b1",
            },
            {
              card_index: 5,
              failed_tries: 1,
            },
          ],
        },
      },
    },
  } satisfies IframeAction<ModuleToJigPlayerMessage>,
  "add-code-session-info-tracing": {
    data: {
      AddCodeSessionInfo: {
        Tracing: {
          stable_module_id: "00000000-0000-4000-8000-00000000005e",
          items: [
            {
              item_id: "00000000-0000-4000-8000-00000000071a",
              best_score: 85,
              tries: 2,
            },
            {
              item_id: "00000000-0000-4000-8000-00000000071b",
              best_score: undefined,
              tries: 0,
            },
          ],
        },
      },
    },
  } satisfies IframeAction<ModuleToJigPlayerMessage>,
  "add-code-session-info-word-puzzles": {
    data: {
      AddCodeSessionInfo: {
        WordPuzzles: {
          stable_module_id: "00000000-0000-4000-8000-00000000005f",
          best_score: 90,
          words_total: 6,
          best_words_found: 5,
          hints_used_on_best: 1,
          best_words: [
            {
              word_id: "00000000-0000-4000-8000-0000000000b1",
              found: true,
              hinted: true,
            },
            {
              word_id: "00000000-0000-4000-8000-0000000000b2",
              found: false,
              hinted: false,
            },
          ],
        },
      },
    },
  } satisfies IframeAction<ModuleToJigPlayerMessage>,
  "add-code-session-info-word-puzzles-unfinished": {
    data: {
      AddCodeSessionInfo: {
        WordPuzzles: {
          stable_module_id: "00000000-0000-4000-8000-00000000005f",
          best_score: undefined,
          words_total: 6,
          best_words_found: 0,
          hints_used_on_best: 0,
          best_words: [],
        },
      },
    },
  } satisfies IframeAction<ModuleToJigPlayerMessage>,
  "next": {
    data: "Next",
  } satisfies IframeAction<ModuleToJigPlayerMessage>,
  "reset-timer": {
    data: {
      ResetTimer: 45,
    },
  } satisfies IframeAction<ModuleToJigPlayerMessage>,
  "pause-timer": {
    data: "PauseTimer",
  } satisfies IframeAction<ModuleToJigPlayerMessage>,
  "unpause-timer": {
    data: "UnpauseTimer",
  } satisfies IframeAction<ModuleToJigPlayerMessage>,
  "jump-to-index": {
    data: {
      JumpToIndex: 2,
    },
  } satisfies IframeAction<ModuleToJigPlayerMessage>,
  "jump-to-id": {
    data: {
      JumpToId: "00000000-0000-4000-8000-00000000000d",
    },
  } satisfies IframeAction<ModuleToJigPlayerMessage>,
  "key-event-arrow": {
    data: {
      KeyEvent: {
        is_osx: true,
        shift: false,
        alt: false,
        ctrl_cmd: false,
        key: "ArrowRight",
      },
    },
  } satisfies IframeAction<ModuleToJigPlayerMessage>,
  "key-event-other": {
    data: {
      KeyEvent: {
        is_osx: false,
        shift: true,
        alt: true,
        ctrl_cmd: true,
        key: {
          Other: "a",
        },
      },
    },
  } satisfies IframeAction<ModuleToJigPlayerMessage>,
  "key-event-arrow-left": {
    data: {
      KeyEvent: {
        is_osx: false,
        shift: false,
        alt: false,
        ctrl_cmd: false,
        key: "ArrowLeft",
      },
    },
  } satisfies IframeAction<ModuleToJigPlayerMessage>,
  "key-event-arrow-up": {
    data: {
      KeyEvent: {
        is_osx: false,
        shift: false,
        alt: false,
        ctrl_cmd: false,
        key: "ArrowUp",
      },
    },
  } satisfies IframeAction<ModuleToJigPlayerMessage>,
  "key-event-arrow-down": {
    data: {
      KeyEvent: {
        is_osx: false,
        shift: false,
        alt: false,
        ctrl_cmd: false,
        key: "ArrowDown",
      },
    },
  } satisfies IframeAction<ModuleToJigPlayerMessage>,
  "key-event-delete": {
    data: {
      KeyEvent: {
        is_osx: false,
        shift: false,
        alt: false,
        ctrl_cmd: false,
        key: "Delete",
      },
    },
  } satisfies IframeAction<ModuleToJigPlayerMessage>,
  "key-event-backspace": {
    data: {
      KeyEvent: {
        is_osx: false,
        shift: false,
        alt: false,
        ctrl_cmd: false,
        key: "Backspace",
      },
    },
  } satisfies IframeAction<ModuleToJigPlayerMessage>,
  "module-assist-none": {
    data: {
      ModuleAssist: undefined,
    },
  } satisfies IframeAction<ModuleToJigPlayerMessage>,
  "module-assist-instructions": {
    data: {
      ModuleAssist: [
        {
          text: "Find the pairs",
          audio: {
            id: "00000000-0000-4000-8000-0000000000a1",
            lib: "User",
          },
          always_show: false,
        },
        "Instructions",
      ],
    },
  } satisfies IframeAction<ModuleToJigPlayerMessage>,
  "module-assist-feedback": {
    data: {
      ModuleAssist: [
        {
          text: undefined,
          audio: {
            id: "00000000-0000-4000-8000-0000000000a1",
            lib: "User",
          },
          always_show: false,
        },
        "Feedback",
      ],
    },
  } satisfies IframeAction<ModuleToJigPlayerMessage>,
  "module-assist-in-activity": {
    data: {
      ModuleAssist: [
        {
          text: "Your question box",
          audio: undefined,
          always_show: true,
        },
        "InActivity",
      ],
    },
  } satisfies IframeAction<ModuleToJigPlayerMessage>,
};

export const jigToModulePlayer = {
  "timer-done": {
    data: "TimerDone",
  } satisfies IframeAction<JigToModulePlayerMessage>,
  "play": {
    data: "Play",
  } satisfies IframeAction<JigToModulePlayerMessage>,
  "pause": {
    data: "Pause",
  } satisfies IframeAction<JigToModulePlayerMessage>,
  "previous": {
    data: "Previous",
  } satisfies IframeAction<JigToModulePlayerMessage>,
  "next": {
    data: "Next",
  } satisfies IframeAction<JigToModulePlayerMessage>,
  "module-assist-done-instructions": {
    data: {
      ModuleAssistDone: "Instructions",
    },
  } satisfies IframeAction<JigToModulePlayerMessage>,
  "module-assist-done-feedback": {
    data: {
      ModuleAssistDone: "Feedback",
    },
  } satisfies IframeAction<JigToModulePlayerMessage>,
  "module-assist-done-in-activity": {
    data: {
      ModuleAssistDone: "InActivity",
    },
  } satisfies IframeAction<JigToModulePlayerMessage>,
};

export const moduleToJigEditor = {
  "append-module": {
    data: {
      AppendModule: {
        id: "00000000-0000-4000-8000-00000000000d",
        stable_id: "00000000-0000-4000-8000-00000000005a",
        kind: "Memory",
        is_complete: true,
      },
    },
  } satisfies IframeAction<ModuleToJigEditorMessage>,
  "append-module-word-puzzles": {
    data: {
      AppendModule: {
        id: "00000000-0000-4000-8000-00000000000e",
        stable_id: "00000000-0000-4000-8000-00000000005f",
        kind: "WordPuzzles",
        is_complete: false,
      },
    },
  } satisfies IframeAction<ModuleToJigEditorMessage>,
  "next": {
    data: "Next",
  } satisfies IframeAction<ModuleToJigEditorMessage>,
  "complete-true": {
    data: {
      Complete: [
        "00000000-0000-4000-8000-00000000000d",
        true,
      ],
    },
  } satisfies IframeAction<ModuleToJigEditorMessage>,
  "complete-false": {
    data: {
      Complete: [
        "00000000-0000-4000-8000-00000000000e",
        false,
      ],
    },
  } satisfies IframeAction<ModuleToJigEditorMessage>,
};

export const moduleToAssetEditor = {
  "publish": {
    data: "Publish",
  } satisfies IframeAction<ModuleToAssetEditorMessage>,
  "open-question-bank": {
    data: "OpenQuestionBank",
  } satisfies IframeAction<ModuleToAssetEditorMessage>,
};

export const assetPlayerToPlayerPopup = {
  "close": {
    data: "Close",
  } satisfies IframeAction<AssetPlayerToPlayerPopup>,
  "close-button-shown-true": {
    data: {
      CloseButtonShown: true,
    },
  } satisfies IframeAction<AssetPlayerToPlayerPopup>,
  "close-button-shown-false": {
    data: {
      CloseButtonShown: false,
    },
  } satisfies IframeAction<AssetPlayerToPlayerPopup>,
  "init-close-button-shown-true": {
    data: {
      CloseButtonShown: true,
    },
  } satisfies IframeInit<AssetPlayerToPlayerPopup>,
  "init-close-button-shown-false": {
    data: {
      CloseButtonShown: false,
    },
  } satisfies IframeInit<AssetPlayerToPlayerPopup>,
};

export const iframeInitRaw = {
  "raw-data-memory": {
    data: {
      content: {
        base: {
          editor_state: {
            step: "One",
            steps_completed: [
              "One",
            ],
          },
          instructions: {
            text: "Find the pairs",
            audio: {
              id: "00000000-0000-4000-8000-0000000000a1",
              lib: "User",
            },
            always_show: false,
          },
          feedback: {
            text: undefined,
            audio: undefined,
            always_show: false,
          },
          mode: "Duplicate",
          pairs: [
            [
              {
                audio: {
                  id: "00000000-0000-4000-8000-0000000000a1",
                  lib: "User",
                },
                card_content: {
                  Text: "shalom",
                },
              },
              {
                audio: undefined,
                card_content: {
                  Image: {
                    id: "00000000-0000-4000-8000-00000000001a",
                    lib: "Global",
                    kind: "gif",
                  },
                },
              },
            ],
          ],
          theme: "Chalkboard",
          background: {
            Color: {
              r: 10,
              g: 20,
              b: 30,
              a: 255,
            },
          },
        },
        player_settings: {
          time_limit: undefined,
          pairs_to_display: undefined,
        },
      },
    },
  } satisfies IframeInit<WasmForm<MemoryModuleData>>,
  "raw-data-matching": {
    data: {
      content: {
        base: {
          editor_state: {
            step: "One",
            steps_completed: [
              "One",
            ],
          },
          instructions: {
            text: "Find the pairs",
            audio: {
              id: "00000000-0000-4000-8000-0000000000a1",
              lib: "User",
            },
            always_show: false,
          },
          feedback: {
            text: undefined,
            audio: undefined,
            always_show: false,
          },
          mode: "WordsAndImages",
          pairs: [
            [
              {
                audio: {
                  id: "00000000-0000-4000-8000-0000000000a1",
                  lib: "User",
                },
                card_content: {
                  Text: "shalom",
                },
              },
              {
                audio: undefined,
                card_content: {
                  Image: {
                    id: "00000000-0000-4000-8000-00000000001a",
                    lib: "Global",
                    kind: "gif",
                  },
                },
              },
            ],
          ],
          theme: "Chalkboard",
          background: {
            Color: {
              r: 10,
              g: 20,
              b: 30,
              a: 255,
            },
          },
        },
        player_settings: {
          n_choices: 3,
          swap: false,
          n_rounds: 1,
          time_limit: undefined,
        },
      },
    },
  } satisfies IframeInit<WasmForm<MatchingModuleData>>,
  "raw-data-flashcards": {
    data: {
      content: {
        base: {
          editor_state: {
            step: "One",
            steps_completed: [
              "One",
            ],
          },
          instructions: {
            text: "Find the pairs",
            audio: {
              id: "00000000-0000-4000-8000-0000000000a1",
              lib: "User",
            },
            always_show: false,
          },
          feedback: {
            text: undefined,
            audio: undefined,
            always_show: false,
          },
          mode: "Translate",
          pairs: [
            [
              {
                audio: {
                  id: "00000000-0000-4000-8000-0000000000a1",
                  lib: "User",
                },
                card_content: {
                  Text: "shalom",
                },
              },
              {
                audio: undefined,
                card_content: {
                  Image: {
                    id: "00000000-0000-4000-8000-00000000001a",
                    lib: "Global",
                    kind: "gif",
                  },
                },
              },
            ],
          ],
          theme: "Chalkboard",
          background: {
            Color: {
              r: 10,
              g: 20,
              b: 30,
              a: 255,
            },
          },
        },
        player_settings: {
          display_mode: "Double",
          view_pairs: undefined,
          swap: false,
        },
      },
    },
  } satisfies IframeInit<WasmForm<FlashcardsModuleData>>,
  "raw-data-card-quiz": {
    data: {
      content: {
        base: {
          editor_state: {
            step: "One",
            steps_completed: [
              "One",
            ],
          },
          instructions: {
            text: "Find the pairs",
            audio: {
              id: "00000000-0000-4000-8000-0000000000a1",
              lib: "User",
            },
            always_show: false,
          },
          feedback: {
            text: undefined,
            audio: undefined,
            always_show: false,
          },
          mode: "Riddles",
          pairs: [
            [
              {
                audio: {
                  id: "00000000-0000-4000-8000-0000000000a1",
                  lib: "User",
                },
                card_content: {
                  Text: "shalom",
                },
              },
              {
                audio: undefined,
                card_content: {
                  Image: {
                    id: "00000000-0000-4000-8000-00000000001a",
                    lib: "Global",
                    kind: "gif",
                  },
                },
              },
            ],
          ],
          theme: "Chalkboard",
          background: {
            Color: {
              r: 10,
              g: 20,
              b: 30,
              a: 255,
            },
          },
        },
        player_settings: {
          n_choices: 3,
          swap: false,
          n_rounds: 3,
          time_limit: undefined,
        },
      },
    },
  } satisfies IframeInit<WasmForm<CardQuizModuleData>>,
  "raw-data-poster": {
    data: {
      content: {
        editor_state: {
          step: "One",
          steps_completed: [
            "One",
          ],
        },
        mode: "Poster",
        audio: undefined,
        base: {
          instructions: {
            text: "Look closely",
            audio: {
              id: "00000000-0000-4000-8000-0000000000a1",
              lib: "User",
            },
            always_show: false,
          },
          feedback: {
            text: undefined,
            audio: undefined,
            always_show: false,
          },
          theme: "Chalkboard",
          backgrounds: {
            layer_1: {
              Image: {
                id: "00000000-0000-4000-8000-00000000001a",
                lib: "Global",
                kind: "gif",
              },
            },
            layer_2: undefined,
          },
          stickers: [
            {
              Text: {
                value: "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}",
                transform: {
                  translation: [
                    0,
                    0,
                    0,
                  ],
                  rotation: [
                    0,
                    0,
                    0,
                    1,
                  ],
                  scale: [
                    1,
                    1,
                    1,
                  ],
                  origin: [
                    0,
                    0,
                    0,
                  ],
                },
                hover_animation: undefined,
                hidden: undefined,
              },
            },
            {
              Text: {
                value: "{\"version\":\"0.1.0\",\"content\":[]}",
                transform: {
                  translation: [
                    0,
                    0,
                    0,
                  ],
                  rotation: [
                    0,
                    0,
                    0,
                    1,
                  ],
                  scale: [
                    1,
                    1,
                    1,
                  ],
                  origin: [
                    0,
                    0,
                    0,
                  ],
                },
                hover_animation: "Grow",
                hidden: {
                  OnClick: "FadeInTop",
                },
              },
            },
          ],
        },
        play_settings: {
          next: "ClickNext",
        },
      },
    },
  } satisfies IframeInit<WasmForm<PosterModuleData>>,
  "raw-data-video": {
    data: {
      content: {
        editor_state: {
          step: "One",
          steps_completed: [
            "One",
          ],
        },
        mode: "Introduction",
        base: {
          instructions: {
            text: "Look closely",
            audio: {
              id: "00000000-0000-4000-8000-0000000000a1",
              lib: "User",
            },
            always_show: false,
          },
          feedback: {
            text: undefined,
            audio: undefined,
            always_show: false,
          },
          theme: "Chalkboard",
          backgrounds: {
            layer_1: {
              Image: {
                id: "00000000-0000-4000-8000-00000000001a",
                lib: "Global",
                kind: "gif",
              },
            },
            layer_2: undefined,
          },
          stickers: [
            {
              Text: {
                value: "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}",
                transform: {
                  translation: [
                    0,
                    0,
                    0,
                  ],
                  rotation: [
                    0,
                    0,
                    0,
                    1,
                  ],
                  scale: [
                    1,
                    1,
                    1,
                  ],
                  origin: [
                    0,
                    0,
                    0,
                  ],
                },
                hover_animation: undefined,
                hidden: undefined,
              },
            },
            {
              Text: {
                value: "{\"version\":\"0.1.0\",\"content\":[]}",
                transform: {
                  translation: [
                    0,
                    0,
                    0,
                  ],
                  rotation: [
                    0,
                    0,
                    0,
                    1,
                  ],
                  scale: [
                    1,
                    1,
                    1,
                  ],
                  origin: [
                    0,
                    0,
                    0,
                  ],
                },
                hover_animation: "Grow",
                hidden: {
                  OnClick: "FadeInTop",
                },
              },
            },
            {
              Embed: {
                host: {
                  Youtube: {
                    url: "dQw4w9WgXcQ",
                    start_at: undefined,
                    end_at: undefined,
                    captions: false,
                    muted: false,
                    autoplay: false,
                    done_action: undefined,
                  },
                },
                transform: {
                  translation: [
                    0,
                    0,
                    0,
                  ],
                  rotation: [
                    0,
                    0,
                    0,
                    1,
                  ],
                  scale: [
                    1,
                    1,
                    1,
                  ],
                  origin: [
                    0,
                    0,
                    0,
                  ],
                },
              },
            },
          ],
        },
      },
    },
  } satisfies IframeInit<WasmForm<VideoModuleData>>,
  "raw-data-embed": {
    data: {
      content: {
        editor_state: {
          step: "One",
          steps_completed: [
            "One",
          ],
        },
        mode: "Quiz",
        base: {
          instructions: {
            text: "Look closely",
            audio: {
              id: "00000000-0000-4000-8000-0000000000a1",
              lib: "User",
            },
            always_show: false,
          },
          feedback: {
            text: undefined,
            audio: undefined,
            always_show: false,
          },
          theme: "Chalkboard",
          backgrounds: {
            layer_1: {
              Image: {
                id: "00000000-0000-4000-8000-00000000001a",
                lib: "Global",
                kind: "gif",
              },
            },
            layer_2: undefined,
          },
          stickers: [
            {
              Text: {
                value: "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}",
                transform: {
                  translation: [
                    0,
                    0,
                    0,
                  ],
                  rotation: [
                    0,
                    0,
                    0,
                    1,
                  ],
                  scale: [
                    1,
                    1,
                    1,
                  ],
                  origin: [
                    0,
                    0,
                    0,
                  ],
                },
                hover_animation: undefined,
                hidden: undefined,
              },
            },
            {
              Text: {
                value: "{\"version\":\"0.1.0\",\"content\":[]}",
                transform: {
                  translation: [
                    0,
                    0,
                    0,
                  ],
                  rotation: [
                    0,
                    0,
                    0,
                    1,
                  ],
                  scale: [
                    1,
                    1,
                    1,
                  ],
                  origin: [
                    0,
                    0,
                    0,
                  ],
                },
                hover_animation: "Grow",
                hidden: {
                  OnClick: "FadeInTop",
                },
              },
            },
          ],
        },
      },
    },
  } satisfies IframeInit<WasmForm<EmbedModuleData>>,
  "raw-data-tapping-board": {
    data: {
      content: {
        base: {
          instructions: {
            text: "Look closely",
            audio: {
              id: "00000000-0000-4000-8000-0000000000a1",
              lib: "User",
            },
            always_show: false,
          },
          feedback: {
            text: undefined,
            audio: undefined,
            always_show: false,
          },
          theme: "Chalkboard",
          backgrounds: {
            layer_1: {
              Image: {
                id: "00000000-0000-4000-8000-00000000001a",
                lib: "Global",
                kind: "gif",
              },
            },
            layer_2: undefined,
          },
          stickers: [
            {
              Text: {
                value: "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}",
                transform: {
                  translation: [
                    0,
                    0,
                    0,
                  ],
                  rotation: [
                    0,
                    0,
                    0,
                    1,
                  ],
                  scale: [
                    1,
                    1,
                    1,
                  ],
                  origin: [
                    0,
                    0,
                    0,
                  ],
                },
                hover_animation: undefined,
                hidden: undefined,
              },
            },
            {
              Text: {
                value: "{\"version\":\"0.1.0\",\"content\":[]}",
                transform: {
                  translation: [
                    0,
                    0,
                    0,
                  ],
                  rotation: [
                    0,
                    0,
                    0,
                    1,
                  ],
                  scale: [
                    1,
                    1,
                    1,
                  ],
                  origin: [
                    0,
                    0,
                    0,
                  ],
                },
                hover_animation: "Grow",
                hidden: {
                  OnClick: "FadeInTop",
                },
              },
            },
          ],
        },
        editor_state: {
          step: "One",
          steps_completed: [
            "One",
          ],
        },
        mode: "Words",
        traces: [
          {
            transform: {
              translation: [
                0,
                0,
                0,
              ],
              rotation: [
                0,
                0,
                0,
                1,
              ],
              scale: [
                1,
                1,
                1,
              ],
              origin: [
                0,
                0,
                0,
              ],
            },
            shape: {
              Rect: [
                0.25,
                0.5,
              ],
            },
            kind: "Correct",
            audio: {
              id: "00000000-0000-4000-8000-0000000000a1",
              lib: "User",
            },
            text: "door",
          },
        ],
        play_settings: {
          hint: "None",
          next: "Continue",
        },
      },
    },
  } satisfies IframeInit<WasmForm<TappingBoardModuleData>>,
  "raw-data-drag-drop": {
    data: {
      content: {
        instructions: {
          text: "Drag the words",
          audio: {
            id: "00000000-0000-4000-8000-0000000000a1",
            lib: "User",
          },
          always_show: false,
        },
        theme: "Chalkboard",
        backgrounds: {
          layer_1: undefined,
          layer_2: undefined,
        },
        items: [
          {
            sticker: {
              Text: {
                value: "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}",
                transform: {
                  translation: [
                    0,
                    0,
                    0,
                  ],
                  rotation: [
                    0,
                    0,
                    0,
                    1,
                  ],
                  scale: [
                    1,
                    1,
                    1,
                  ],
                  origin: [
                    0,
                    0,
                    0,
                  ],
                },
                hover_animation: undefined,
                hidden: undefined,
              },
            },
            kind: "Static",
          },
          {
            sticker: {
              Text: {
                value: "{\"version\":\"0.1.0\",\"content\":[]}",
                transform: {
                  translation: [
                    0,
                    0,
                    0,
                  ],
                  rotation: [
                    0,
                    0,
                    0,
                    1,
                  ],
                  scale: [
                    1,
                    1,
                    1,
                  ],
                  origin: [
                    0,
                    0,
                    0,
                  ],
                },
                hover_animation: "Grow",
                hidden: {
                  OnClick: "FadeInTop",
                },
              },
            },
            kind: {
              Interactive: {
                audio: {
                  id: "00000000-0000-4000-8000-0000000000a1",
                  lib: "User",
                },
                target_transform: {
                  translation: [
                    0,
                    0,
                    0,
                  ],
                  rotation: [
                    0,
                    0,
                    0,
                    1,
                  ],
                  scale: [
                    1,
                    1,
                    1,
                  ],
                  origin: [
                    0,
                    0,
                    0,
                  ],
                },
              },
            },
          },
        ],
        editor_state: {
          step: "One",
          steps_completed: [
            "One",
          ],
        },
        mode: "SettingTable",
        target_areas: [
          {
            trace: {
              transform: {
                translation: [
                  0,
                  0,
                  0,
                ],
                rotation: [
                  0,
                  0,
                  0,
                  1,
                ],
                scale: [
                  1,
                  1,
                  1,
                ],
                origin: [
                  0,
                  0,
                  0,
                ],
              },
              shape: {
                Rect: [
                  0.25,
                  0.5,
                ],
              },
              kind: "Correct",
              audio: {
                id: "00000000-0000-4000-8000-0000000000a1",
                lib: "User",
              },
              text: "door",
            },
          },
        ],
        play_settings: {
          time_limit: undefined,
          hint: "None",
        },
        feedback: {
          text: undefined,
          audio: undefined,
          always_show: false,
        },
      },
    },
  } satisfies IframeInit<WasmForm<DragDropModuleData>>,
  "raw-data-cover": {
    data: {
      content: {
        editor_state: {
          step: "One",
          steps_completed: [
            "One",
          ],
        },
        base: {
          instructions: {
            text: "Look closely",
            audio: {
              id: "00000000-0000-4000-8000-0000000000a1",
              lib: "User",
            },
            always_show: false,
          },
          feedback: {
            text: undefined,
            audio: undefined,
            always_show: false,
          },
          theme: "Chalkboard",
          backgrounds: {
            layer_1: {
              Image: {
                id: "00000000-0000-4000-8000-00000000001a",
                lib: "Global",
                kind: "gif",
              },
            },
            layer_2: undefined,
          },
          stickers: [
            {
              Text: {
                value: "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}",
                transform: {
                  translation: [
                    0,
                    0,
                    0,
                  ],
                  rotation: [
                    0,
                    0,
                    0,
                    1,
                  ],
                  scale: [
                    1,
                    1,
                    1,
                  ],
                  origin: [
                    0,
                    0,
                    0,
                  ],
                },
                hover_animation: undefined,
                hidden: undefined,
              },
            },
            {
              Text: {
                value: "{\"version\":\"0.1.0\",\"content\":[]}",
                transform: {
                  translation: [
                    0,
                    0,
                    0,
                  ],
                  rotation: [
                    0,
                    0,
                    0,
                    1,
                  ],
                  scale: [
                    1,
                    1,
                    1,
                  ],
                  origin: [
                    0,
                    0,
                    0,
                  ],
                },
                hover_animation: "Grow",
                hidden: {
                  OnClick: "FadeInTop",
                },
              },
            },
          ],
        },
        audio: undefined,
        play_settings: {
          next: "Auto",
        },
      },
    },
  } satisfies IframeInit<WasmForm<CoverModuleData>>,
  "raw-data-resource-cover": {
    data: {
      content: {
        editor_state: {
          step: "One",
          steps_completed: [
            "One",
          ],
        },
        base: {
          instructions: {
            text: "Look closely",
            audio: {
              id: "00000000-0000-4000-8000-0000000000a1",
              lib: "User",
            },
            always_show: false,
          },
          feedback: {
            text: undefined,
            audio: undefined,
            always_show: false,
          },
          theme: "Blank",
          backgrounds: {
            layer_1: {
              Image: {
                id: "00000000-0000-4000-8000-00000000001a",
                lib: "Global",
                kind: "gif",
              },
            },
            layer_2: undefined,
          },
          stickers: [
            {
              Text: {
                value: "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}",
                transform: {
                  translation: [
                    0,
                    0,
                    0,
                  ],
                  rotation: [
                    0,
                    0,
                    0,
                    1,
                  ],
                  scale: [
                    1,
                    1,
                    1,
                  ],
                  origin: [
                    0,
                    0,
                    0,
                  ],
                },
                hover_animation: undefined,
                hidden: undefined,
              },
            },
            {
              Text: {
                value: "{\"version\":\"0.1.0\",\"content\":[]}",
                transform: {
                  translation: [
                    0,
                    0,
                    0,
                  ],
                  rotation: [
                    0,
                    0,
                    0,
                    1,
                  ],
                  scale: [
                    1,
                    1,
                    1,
                  ],
                  origin: [
                    0,
                    0,
                    0,
                  ],
                },
                hover_animation: "Grow",
                hidden: {
                  OnClick: "FadeInTop",
                },
              },
            },
          ],
        },
      },
    },
  } satisfies IframeInit<WasmForm<ResourceCoverModuleData>>,
  "raw-data-find-answer": {
    data: {
      content: {
        base: {
          instructions: {
            text: "Look closely",
            audio: {
              id: "00000000-0000-4000-8000-0000000000a1",
              lib: "User",
            },
            always_show: false,
          },
          feedback: {
            text: undefined,
            audio: undefined,
            always_show: false,
          },
          theme: "Chalkboard",
          backgrounds: {
            layer_1: {
              Image: {
                id: "00000000-0000-4000-8000-00000000001a",
                lib: "Global",
                kind: "gif",
              },
            },
            layer_2: undefined,
          },
          stickers: [
            {
              Text: {
                value: "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}",
                transform: {
                  translation: [
                    0,
                    0,
                    0,
                  ],
                  rotation: [
                    0,
                    0,
                    0,
                    1,
                  ],
                  scale: [
                    1,
                    1,
                    1,
                  ],
                  origin: [
                    0,
                    0,
                    0,
                  ],
                },
                hover_animation: undefined,
                hidden: undefined,
              },
            },
            {
              Text: {
                value: "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Questions appear here / שאלות מופיעות כאן\",\"element\":\"P2\"}]}]}",
                transform: {
                  translation: [
                    0,
                    -0.35,
                    0,
                  ],
                  rotation: [
                    0,
                    0,
                    0,
                    1,
                  ],
                  scale: [
                    1,
                    1,
                    1,
                  ],
                  origin: [
                    0,
                    0,
                    0,
                  ],
                },
                hover_animation: undefined,
                hidden: undefined,
              },
            },
            {
              Text: {
                value: "{\"version\":\"0.1.0\",\"content\":[]}",
                transform: {
                  translation: [
                    0,
                    0,
                    0,
                  ],
                  rotation: [
                    0,
                    0,
                    0,
                    1,
                  ],
                  scale: [
                    1,
                    1,
                    1,
                  ],
                  origin: [
                    0,
                    0,
                    0,
                  ],
                },
                hover_animation: "Grow",
                hidden: {
                  OnClick: "FadeInTop",
                },
              },
            },
          ],
        },
        editor_state: {
          step: "One",
          steps_completed: [
            "One",
          ],
        },
        mode: "MultipleChoice",
        questions: [
          {
            title: "Q1",
            question_text: "Where is the door?",
            question_audio: {
              id: "00000000-0000-4000-8000-0000000000a1",
              lib: "User",
            },
            incorrect_audio: undefined,
            correct_audio: undefined,
            traces: [
              {
                transform: {
                  translation: [
                    0,
                    0,
                    0,
                  ],
                  rotation: [
                    0,
                    0,
                    0,
                    1,
                  ],
                  scale: [
                    1,
                    1,
                    1,
                  ],
                  origin: [
                    0,
                    0,
                    0,
                  ],
                },
                shape: {
                  Rect: [
                    0.25,
                    0.5,
                  ],
                },
                kind: "Correct",
                audio: {
                  id: "00000000-0000-4000-8000-0000000000a1",
                  lib: "User",
                },
                text: "door",
              },
            ],
          },
        ],
        question_field: {
          Text: 1,
        },
        play_settings: {
          ordering: "InOrder",
          n_attempts: 3,
          time_limit: undefined,
        },
      },
    },
  } satisfies IframeInit<WasmForm<FindAnswerModuleData>>,
  "raw-data-legacy": {
    data: {
      game_id: "web-stories-1",
      slide_id: "0",
    },
  } satisfies IframeInit<WasmForm<LegacyModuleData>>,
  "raw-data-tracing": {
    data: {
      content: {
        base: {
          instructions: {
            text: "Look closely",
            audio: {
              id: "00000000-0000-4000-8000-0000000000a1",
              lib: "User",
            },
            always_show: false,
          },
          feedback: {
            text: undefined,
            audio: undefined,
            always_show: false,
          },
          theme: "Chalkboard",
          backgrounds: {
            layer_1: {
              Image: {
                id: "00000000-0000-4000-8000-00000000001a",
                lib: "Global",
                kind: "gif",
              },
            },
            layer_2: undefined,
          },
          stickers: [
            {
              Text: {
                value: "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}",
                transform: {
                  translation: [
                    0,
                    0,
                    0,
                  ],
                  rotation: [
                    0,
                    0,
                    0,
                    1,
                  ],
                  scale: [
                    1,
                    1,
                    1,
                  ],
                  origin: [
                    0,
                    0,
                    0,
                  ],
                },
                hover_animation: undefined,
                hidden: undefined,
              },
            },
            {
              Text: {
                value: "{\"version\":\"0.1.0\",\"content\":[]}",
                transform: {
                  translation: [
                    0,
                    0,
                    0,
                  ],
                  rotation: [
                    0,
                    0,
                    0,
                    1,
                  ],
                  scale: [
                    1,
                    1,
                    1,
                  ],
                  origin: [
                    0,
                    0,
                    0,
                  ],
                },
                hover_animation: "Grow",
                hidden: {
                  OnClick: "FadeInTop",
                },
              },
            },
          ],
        },
        editor_state: {
          step: "One",
          steps_completed: [
            "One",
          ],
        },
        source: {
          SharedAlphabet: {
            id: "00000000-0000-4000-8000-0000000000ab",
            case: "Lower",
          },
        },
        selection: {
          Range: {
            from: "а",
            to: "б",
          },
        },
        items: [
          {
            id: "00000000-0000-4000-8000-00000000071a",
            label: "а",
            strokes: [
              {
                path: "M 600 400 C 450 350 350 500 400 700 Q 500 800 600 700",
              },
              {
                path: "M 600 400 L 600 780",
              },
            ],
            lane_width: 120.5,
            guide: {
              Outline: "M 380 380 L 620 380 L 620 780 L 380 780 Z",
            },
            audio: {
              id: "00000000-0000-4000-8000-0000000000a1",
              lib: "User",
            },
          },
          {
            id: "00000000-0000-4000-8000-00000000071b",
            label: "б",
            strokes: [
              {
                path: "M 650 200 L 400 300 L 400 780",
              },
            ],
            lane_width: 160,
            guide: {
              Image: {
                id: "00000000-0000-4000-8000-00000000001a",
                lib: "Global",
                kind: "gif",
              },
            },
            audio: undefined,
          },
        ],
        play_settings: {
          passing_score: 85,
          strictness: "Strict",
          attempts: {
            Limited: 3,
          },
          out_of_order: "ContinueLosePoints",
          show_start: false,
          show_score: false,
          student_picks_color: false,
          unlock_cursors: false,
        },
      },
    },
  } satisfies IframeInit<WasmForm<TracingModuleData>>,
  "raw-data-word-puzzles": {
    data: {
      content: {
        base: {
          instructions: {
            text: "Solve the Animals crossword",
            audio: {
              id: "00000000-0000-4000-8000-0000000000a1",
              lib: "User",
            },
            always_show: false,
          },
          feedback: {
            text: undefined,
            audio: undefined,
            always_show: false,
          },
          theme: "Chalkboard",
          backgrounds: {
            layer_1: undefined,
            layer_2: undefined,
          },
          stickers: [
            {
              Text: {
                value: "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}",
                transform: {
                  translation: [
                    0,
                    0,
                    0,
                  ],
                  rotation: [
                    0,
                    0,
                    0,
                    1,
                  ],
                  scale: [
                    1,
                    1,
                    1,
                  ],
                  origin: [
                    0,
                    0,
                    0,
                  ],
                },
                hover_animation: undefined,
                hidden: undefined,
              },
            },
          ],
        },
        editor_state: {
          step: "One",
          steps_completed: [
            "One",
          ],
        },
        mode: "Crossword",
        topic: {
          text: "Animals",
          age: "Ages10To13",
          language: "English",
        },
        words: [
          {
            id: "00000000-0000-4000-8000-0000000000b1",
            text: "Tiger",
            origin: "Suggested",
            image: {
              id: "00000000-0000-4000-8000-00000000001a",
              lib: "Global",
              kind: "gif",
            },
            audio: {
              id: "00000000-0000-4000-8000-0000000000a1",
              lib: "User",
            },
            clue: {
              text: "A big striped cat",
              origin: "Suggested",
              image: undefined,
              audio: undefined,
            },
          },
          {
            id: "00000000-0000-4000-8000-0000000000b2",
            text: "Lion",
            origin: "Suggested",
            image: undefined,
            audio: undefined,
            clue: {
              text: "It has a mane",
              origin: "Suggested",
              image: undefined,
              audio: undefined,
            },
          },
          {
            id: "00000000-0000-4000-8000-0000000000b3",
            text: "Zebra",
            origin: "Teacher",
            image: undefined,
            audio: undefined,
            clue: {
              text: "A striped horse",
              origin: "Teacher",
              image: undefined,
              audio: undefined,
            },
          },
          {
            id: "00000000-0000-4000-8000-0000000000b4",
            text: "Bear",
            origin: "Teacher",
            image: undefined,
            audio: undefined,
            clue: {
              text: "It sleeps all winter",
              origin: "Teacher",
              image: undefined,
              audio: undefined,
            },
          },
          {
            id: "00000000-0000-4000-8000-0000000000b5",
            text: "Ant",
            origin: "Teacher",
            image: undefined,
            audio: undefined,
            clue: {
              text: "",
              origin: "Teacher",
              image: {
                id: "00000000-0000-4000-8000-00000000001a",
                lib: "Global",
                kind: "gif",
              },
              audio: {
                id: "00000000-0000-4000-8000-0000000000a1",
                lib: "User",
              },
            },
          },
        ],
        word_search: {
          size: 8,
          cells: [
            "L",
            "I",
            "O",
            "N",
            "M",
            "K",
            "P",
            "T",
            "Z",
            "D",
            "S",
            "U",
            "H",
            "C",
            "W",
            "I",
            "F",
            "E",
            "V",
            "Y",
            "O",
            "J",
            "L",
            "G",
            "M",
            "K",
            "B",
            "S",
            "N",
            "D",
            "U",
            "E",
            "H",
            "C",
            "T",
            "R",
            "F",
            "V",
            "Y",
            "R",
            "O",
            "N",
            "P",
            "D",
            "A",
            "K",
            "M",
            "S",
            "A",
            "U",
            "H",
            "L",
            "C",
            "W",
            "F",
            "V",
            "Y",
            "S",
            "D",
            "J",
            "R",
            "A",
            "E",
            "B",
          ],
          placements: [
            {
              word_id: "00000000-0000-4000-8000-0000000000b1",
              row: 0,
              col: 7,
              dir: "Down",
            },
            {
              word_id: "00000000-0000-4000-8000-0000000000b2",
              row: 0,
              col: 0,
              dir: "Across",
            },
            {
              word_id: "00000000-0000-4000-8000-0000000000b3",
              row: 1,
              col: 0,
              dir: "DiagonalDown",
            },
            {
              word_id: "00000000-0000-4000-8000-0000000000b4",
              row: 7,
              col: 7,
              dir: "AcrossBack",
            },
            {
              word_id: "00000000-0000-4000-8000-0000000000b5",
              row: 6,
              col: 0,
              dir: "DiagonalUp",
            },
          ],
          seed: 3735928559,
          grid_size: {
            Fixed: 8,
          },
        },
        crossword: {
          rows: 6,
          cols: 5,
          entries: [
            {
              word_id: "00000000-0000-4000-8000-0000000000b5",
              row: 0,
              col: 0,
              across: false,
              number: 1,
            },
            {
              word_id: "00000000-0000-4000-8000-0000000000b3",
              row: 1,
              col: 3,
              across: false,
              number: 2,
            },
            {
              word_id: "00000000-0000-4000-8000-0000000000b1",
              row: 2,
              col: 0,
              across: true,
              number: 3,
            },
            {
              word_id: "00000000-0000-4000-8000-0000000000b4",
              row: 5,
              col: 1,
              across: true,
              number: 4,
            },
          ],
          unplaced: [
            "00000000-0000-4000-8000-0000000000b2",
          ],
          seed: 42,
        },
        play_settings: {
          directions: {
            across: true,
            down: true,
            diagonal: true,
            backwards: true,
          },
          word_list_shows: "Pictures",
          timer: {
            CountDown: {
              seconds: 240,
            },
          },
          hints: false,
          play_word_sound: false,
          show_score: false,
          crossword_input: "LetterTiles",
          check_answers: "AsTheyType",
        },
      },
    },
  } satisfies IframeInit<WasmForm<WordPuzzlesModuleData>>,
};
