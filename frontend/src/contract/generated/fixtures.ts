// Generated, do not edit. Regenerate with `task contract:generate`.
// Source of truth: shared/rust (see documentation/docs/frontend/contract.md).

import type {
  Account,
  AccountError,
  AccountIfAuthorized,
  AdditionalResourceCreateRequest,
  AdditionalResourceUpdateRequest,
  AdminHtmlPackageListQuery,
  AdminSchool,
  AgentImageSearchQuery,
  AgentJigListQuery,
  AgentJigUpdateRequest,
  AgentModuleCreateRequest,
  AgentModuleUpdateRequest,
  AgentOwnImagesQuery,
  AlefBetWheelModuleData,
  ApiError,
  AppliedCoupon,
  AssessReviewBrief,
  AssessReviewThemeRequest,
  AssetIdResource,
  Attempts,
  Base64,
  BillingError,
  Body,
  BriefField,
  BrowseMembersQuery,
  BrowsePublicUserFollowersQuery,
  BrowsePublicUserFollowingsQuery,
  BrowsePublicUserJigsQuery,
  BrowsePublicUserPlaylistsQuery,
  BrowsePublicUserResourcesQuery,
  BuildRequest,
  BuildStatus,
  CardContent,
  CardQuizModuleData,
  CardsBaseContent,
  CardsCard,
  CardsMode,
  Category,
  ChatRequest,
  ChatResponse,
  ChatStep,
  CircleBrowseQuery,
  CircleSearchQuery,
  CircleUpdateRequest,
  Class,
  ClassAgeRange,
  ClassCreateRequest,
  ClassCreationListResponse,
  ClassListResponse,
  ClassUpdateRequest,
  ConfigError,
  ConnectedAppRequest,
  CourseBrowseQuery,
  CourseCreateRequest,
  CourseSearchQuery,
  CourseUnitUpdateRequest,
  CourseUpdateAdminDataRequest,
  CourseUpdateDraftDataRequest,
  CoverModuleData,
  CoverPlaySettings,
  CreateProfileRequest,
  CreateResponse,
  CreateSchoolAccountRequest,
  CreateSessionResponse,
  DigSiteModuleData,
  DragDropContent,
  DragDropModuleData,
  EmbedModuleData,
  EmptyError,
  EntryCodeResponse,
  FamilyJig,
  FeedbackSticker,
  FindAnswerModuleData,
  FlashcardsModuleData,
  GivenJigListResponse,
  GivenJigUpdateRequest,
  GoogleAddressType,
  GridSize,
  Hotspot,
  HtmlPackageCreateRequest,
  HtmlPackageModuleData,
  ImageAiMessageRequest,
  ImageAiMessageResponse,
  ImageAiRun,
  ImageAiRunStatusResponse,
  ImageAiSaveRequest,
  ImageAiServiceCall,
  ImageAiSessionListResponse,
  ImageBrowseQuery,
  ImageGenerateRequest,
  ImageGenerateResponse,
  ImageGenerationSettingsResponse,
  ImageSearchQuery,
  ImageUpdateRequest,
  ItemSource,
  JigBrowseQuery,
  JigCodeListRequest,
  JigCodeResponse,
  JigCodeUpdateRequest,
  JigCreateRequest,
  JigCurationUpdateRequest,
  JigData,
  JigListLikedRequest,
  JigPlaySession,
  JigPlaySessionCardQuizRound,
  JigPlaySessionMatchingCard,
  JigRating,
  JigReport,
  JigResponse,
  JigSearchQuery,
  JigUpdateAdminDataRequest,
  JigUpdateDraftDataRequest,
  LegacyDesignSticker,
  LegacyModuleData,
  ListEntryQuery,
  ListPlayedRequest,
  ListenQuery,
  ListenResponse,
  MatchingModuleData,
  MediaGroupKind,
  MemoryModuleData,
  MetadataNotFound,
  ModuleAssist,
  ModuleKind,
  PatchProfileAdminDataRequest,
  PatchProfileRequest,
  PathCommand,
  PlaylistBrowseQuery,
  PlaylistCreateRequest,
  PlaylistListLikedRequest,
  PlaylistSearchQuery,
  PlaylistUpdateAdminDataRequest,
  PlaylistUpdateDraftDataRequest,
  PosterModuleData,
  PosterPlaySettings,
  ProposedBank,
  PublicUser,
  PublicUserUserBrowseQuery,
  Publish,
  Puzzle,
  PuzzleItem,
  QuestionBankResponse,
  QuestionBankUpdateRequest,
  RegenerateRequest,
  ResourceBrowseQuery,
  ResourceCoverModuleData,
  ResourceCreateRequest,
  ResourceCurationUpdateRequest,
  ResourceListLikedRequest,
  ResourceReport,
  ResourceSearchQuery,
  ResourceUpdateAdminDataRequest,
  ResourceUpdateDraftDataRequest,
  SayItModuleData,
  SaySomething,
  School,
  SchoolNameValue,
  SearchPublicUserQuery,
  SearchSchoolsParams,
  SearchSettingsResponse,
  Selection,
  ServiceError,
  ShoreshWheelModuleData,
  Slide,
  Soundboard,
  SoundboardItem,
  SourceFileQuery,
  SourceResponse,
  Sprite,
  StudentGivenResponse,
  StudentJigListResponse,
  StudentJigPlay,
  StudentJigState,
  StudentMeResponse,
  Subscription,
  SuggestCluesRequest,
  SuggestCluesResponse,
  SuggestSayingsRequest,
  SuggestSayingsResponse,
  SuggestWordsRequest,
  SuggestWordsResponse,
  SuggestionsResponse,
  TalkType,
  TalkTypeItem,
  TappingBoardModuleData,
  Text,
  TextDirection,
  ThemeId,
  Timer,
  Topic,
  TracingAlphabetCreateRequest,
  TracingAlphabetListResponse,
  TracingAlphabetResponse,
  TracingAlphabetUpdateRequest,
  TracingGlyphUpdateRequest,
  TracingModuleData,
  UpdateCategoryRequest,
  UpdateEntryRequest,
  UpdateImageGenerationSettingsRequest,
  UpdateSchoolAccountRequest,
  UpdateSearchSettingsRequest,
  UpdateSubscriptionPlansRequest,
  UpdateSubscriptionRecord,
  UpgradeSubscriptionPlanRequest,
  UserColorResponse,
  UserColorValueRequest,
  UserImageCreateRequest,
  UserImageListQuery,
  UserLookupQuery,
  UserOrMe,
  UserProfile,
  UserProfileExport,
  UserRecentImageListRequest,
  UserRecentImageUpsertRequest,
  UserSearchQuery,
  UserUserBrowseQuery,
  VerifyResetEmailRequest,
  Video,
  VideoModuleData,
  WebImageSearchQuery,
  WordPuzzlesContent,
  WordPuzzlesModuleData,
  YoutubeEmbed,
} from "./types";

export const accountErrorBadRequest = {
  "BadRequest": "bad"
} satisfies AccountError;

export const accountErrorForbidden = "Forbidden" satisfies AccountError;

export const accountErrorInternal = "InternalServerError" satisfies AccountError;

export const accountErrorNotFound = {
  "NotFound": "school"
} satisfies AccountError;

export const accountErrorSchoolExists = {
  "SchoolExists": "00000000-0000-4000-8000-00000000005c"
} satisfies AccountError;

export const accountErrorSchoolNameExists = {
  "SchoolNameExists": "Hillel"
} satisfies AccountError;

export const accountErrorService = {
  "Service": "Forbidden"
} satisfies AccountError;

export const accountErrorStripe = "Stripe" satisfies AccountError;

/** What a wasm-built client sent; the backend form ignores the extra field. */
export const accountErrorStripeWasm = {
  "Stripe": []
} satisfies { Stripe: [] };

export const accountErrorUserHasAccount = "UserHasAccount" satisfies AccountError;

export const aiCreatorBriefFields = [
  "jig_type",
  "topic",
  "age_group",
  "number_of_questions",
  "activities"
] satisfies Array<BriefField>;

export const aiCreatorBuildRequest = {
  "brief": {
    "activities": [
      "CardQuiz",
      "Matching",
      "WordPuzzles"
    ],
    "age_band": "7-9",
    "age_ranges": [
      "00000000-0000-4000-8000-000000000071"
    ],
    "allow_general_knowledge": true,
    "difficulty": "Hard",
    "jig_type": "assess_review",
    "language": "he",
    "question_count": 20,
    "source_capacity": 12,
    "source_ids": [
      "00000000-0000-4000-8000-000000000501",
      "00000000-0000-4000-8000-000000000502"
    ],
    "sources": [
      {
        "kind": "Pdf",
        "name": "Lesson.pdf",
        "pages": 4
      },
      {
        "kind": "Link",
        "name": "example.org",
        "pages": null
      }
    ],
    "sources_done": true,
    "theme": "HebrewReading",
    "topic": "Chanukah"
  },
  "jig_id": "00000000-0000-4000-8000-000000000001",
  "review": true
} satisfies BuildRequest;

export const aiCreatorBuildStatusFailed = {
  "activities": 3,
  "awaiting_review": false,
  "done": false,
  "error": {
    "code": "upstream",
    "saved_count": 10
  },
  "jig_id": "00000000-0000-4000-8000-000000000001",
  "latest": [
    {
      "answer": "A dreidel",
      "n": 10,
      "question": "What do we spin?"
    }
  ],
  "pages": 4,
  "questions_checked": 5,
  "questions_written": 10,
  "step": 3,
  "total": 20
} satisfies BuildStatus;

export const aiCreatorChatRequest = {
  "brief": {
    "activities": [
      "CardQuiz",
      "Matching",
      "WordPuzzles"
    ],
    "age_band": "7-9",
    "age_ranges": [
      "00000000-0000-4000-8000-000000000071"
    ],
    "allow_general_knowledge": true,
    "difficulty": "Hard",
    "jig_type": "assess_review",
    "language": "he",
    "question_count": 20,
    "source_capacity": 12,
    "source_ids": [
      "00000000-0000-4000-8000-000000000501",
      "00000000-0000-4000-8000-000000000502"
    ],
    "sources": [
      {
        "kind": "Pdf",
        "name": "Lesson.pdf",
        "pages": 4
      },
      {
        "kind": "Link",
        "name": "example.org",
        "pages": null
      }
    ],
    "sources_done": true,
    "theme": "HebrewReading",
    "topic": "Chanukah"
  },
  "messages": [
    {
      "role": "User",
      "text": "A Chanukah review"
    },
    {
      "role": "Assistant",
      "text": "Which age group?"
    }
  ],
  "typed": true,
  "user_text": "Grade 2"
} satisfies ChatRequest;

export const aiCreatorChatResponse = {
  "assistant_text": "Your lesson supports 12 questions.",
  "brief": {
    "activities": [
      "CardQuiz",
      "Matching",
      "WordPuzzles"
    ],
    "age_band": "7-9",
    "age_ranges": [
      "00000000-0000-4000-8000-000000000071"
    ],
    "allow_general_knowledge": true,
    "difficulty": "Hard",
    "jig_type": "assess_review",
    "language": "he",
    "question_count": 20,
    "source_capacity": 12,
    "source_ids": [
      "00000000-0000-4000-8000-000000000501",
      "00000000-0000-4000-8000-000000000502"
    ],
    "sources": [
      {
        "kind": "Pdf",
        "name": "Lesson.pdf",
        "pages": 4
      },
      {
        "kind": "Link",
        "name": "example.org",
        "pages": null
      }
    ],
    "sources_done": true,
    "theme": "HebrewReading",
    "topic": "Chanukah"
  },
  "chips": [
    "Use 12",
    "Add general knowledge"
  ],
  "missing": [
    "age_group",
    "number_of_questions"
  ],
  "ready": false,
  "recommended_count": 12,
  "step": "ShortLesson",
  "theme_preview": "HebrewReading"
} satisfies ChatResponse;

export const aiCreatorChatStep = "Activities" satisfies ChatStep;

export const aiCreatorProposedBank = {
  "changed": [
    "00000000-0000-4000-8000-0000000009e2"
  ],
  "proposed_bank": {
    "brief": {
      "activities": [
        "CardQuiz",
        "Matching",
        "WordPuzzles"
      ],
      "age_band": "7-9",
      "age_ranges": [
        "00000000-0000-4000-8000-000000000071"
      ],
      "allow_general_knowledge": true,
      "difficulty": "Hard",
      "jig_type": "assess_review",
      "language": "he",
      "question_count": 20,
      "source_capacity": 12,
      "source_ids": [
        "00000000-0000-4000-8000-000000000501",
        "00000000-0000-4000-8000-000000000502"
      ],
      "sources": [
        {
          "kind": "Pdf",
          "name": "Lesson.pdf",
          "pages": 4
        },
        {
          "kind": "Link",
          "name": "example.org",
          "pages": null
        }
      ],
      "sources_done": true,
      "theme": "HebrewReading",
      "topic": "Chanukah"
    },
    "questions": [
      {
        "answer": "Eight",
        "audio": {
          "id": "00000000-0000-4000-8000-0000000000a1",
          "lib": "User"
        },
        "fits": [
          "CardQuiz",
          "Matching",
          "Memory",
          "Flashcards",
          "WordPuzzles"
        ],
        "id": "00000000-0000-4000-8000-0000000009e1",
        "question": "How many nights is Chanukah?",
        "source_ref": "Lesson p.2"
      },
      {
        "answer": "A dreidel with four sides",
        "audio": null,
        "fits": [
          "CardQuiz",
          "Matching",
          "Memory",
          "Flashcards"
        ],
        "id": "00000000-0000-4000-8000-0000000009e2",
        "question": "What do we spin?",
        "source_ref": null
      }
    ],
    "sources": [
      {
        "kind": "Pdf",
        "name": "Lesson.pdf",
        "pages": 4
      }
    ]
  },
  "sources_expired": true
} satisfies ProposedBank;

export const aiCreatorRegenerateRequest = {
  "question_id": "00000000-0000-4000-8000-0000000009e2",
  "questions": [
    {
      "answer": "A top",
      "audio": null,
      "id": "00000000-0000-4000-8000-0000000009e2",
      "question": "What do we spin?",
      "source_ref": null
    }
  ]
} satisfies RegenerateRequest;

export const aiCreatorSourceFileQuery = {
  "kind": "pdf",
  "name": "Lesson.pdf"
} satisfies SourceFileQuery;

export const aiCreatorSourceResponse = {
  "chars": 8123,
  "kind": "Pdf",
  "name": "Lesson.pdf",
  "pages": 4,
  "source_id": "00000000-0000-4000-8000-000000000501"
} satisfies SourceResponse;

export const aiCreatorSuggestions = {
  "holiday": {
    "days_until": 9,
    "erev_date": "2024-12-25",
    "name": "Chanukah",
    "starts_on": "2024-12-26"
  },
  "next_parsha": null,
  "parsha": {
    "name": "Vayeshev",
    "shabbat_date": "2024-12-21"
  }
} satisfies SuggestionsResponse;

export const apiErrorConfig = {
  "PathError": {}
} satisfies ApiError<ServiceError>;

/** Accepted on input only; see fixtures/api-error-empty-swallows-config.json for what the backend reads. */
export const apiErrorEmptySwallowsConfig = {
  "PathError": {}
} satisfies ApiError<EmptyError>;

/** Accepted on input only; see fixtures/api-error-legacy-message.json for what the backend reads. */
export const apiErrorLegacyMessage = {
  "message": "Route not found"
} satisfies ApiError<EmptyError>;

export const apiErrorService = "Forbidden" satisfies ApiError<ServiceError>;

/** Accepted on input only; see fixtures/assess-review-brief-partial-input.json for what the backend reads. */
export const assessReviewBriefPartialInput = {
  "question_count": 5,
  "topic": "Purim"
} satisfies Partial<AssessReviewBrief>;

export const assessReviewThemeRequest = {
  "module_ids": [
    "00000000-0000-4000-8000-00000000002a"
  ],
  "theme": "Chalkboard"
} satisfies AssessReviewThemeRequest;

export const base64 = "aHR0cHM6Ly9leGFtcGxlLm9yZy9hLnBuZw==" satisfies Base64;

/** Accepted on input only; see fixtures/base64-reads-plain-string.json for what the backend reads. */
export const base64ReadsPlainString = "https://example.org/a.png" satisfies Base64;

export const billingErrorIncorrectPlanType = {
  "IncorrectPlanType": {
    "expected": "School",
    "found": "Individual"
  }
} satisfies BillingError;

export const billingErrorInternal = "InternalServerError" satisfies BillingError;

export const billingErrorInvalidSetupIntentId = "InvalidSetupIntentId" satisfies BillingError;

export const billingErrorMissingStripeSignature = "MissingStripeSignature" satisfies BillingError;

export const billingErrorNoActiveSubscription = "NoActiveSubscription" satisfies BillingError;

export const billingErrorNoCanceledSubscription = "NoCanceledSubscription" satisfies BillingError;

export const billingErrorNotFound = {
  "NotFound": "plan"
} satisfies BillingError;

export const billingErrorSchoolNotFound = "SchoolNotFound" satisfies BillingError;

export const billingErrorService = {
  "Service": {
    "DisabledService": "Stripe"
  }
} satisfies BillingError;

export const billingErrorStripe = "Stripe" satisfies BillingError;

/** What a wasm-built client sent; the backend form ignores the extra field. */
export const billingErrorStripeWasm = {
  "Stripe": []
} satisfies { Stripe: [] };

export const billingErrorSubscriptionExists = "SubscriptionExists" satisfies BillingError;

export const billingErrorSubscriptionNotPaused = "SubscriptionNotPaused" satisfies BillingError;

export const bodyAlefBetWheel = {
  "alefBetWheel": {
    "content": {
      "base": {
        "backgrounds": {
          "layer_1": null,
          "layer_2": null
        },
        "feedback": {
          "audio": null,
          "text": null
        },
        "instructions": {
          "audio": {
            "id": "00000000-0000-4000-8000-0000000000a1",
            "lib": "User"
          },
          "text": "Build each word"
        },
        "stickers": [
          {
            "Text": {
              "hidden": null,
              "hover_animation": null,
              "transform": {
                "origin": [
                  0.0,
                  0.0,
                  0.0
                ],
                "rotation": [
                  0.0,
                  0.0,
                  0.0,
                  1.0
                ],
                "scale": [
                  1.0,
                  1.0,
                  1.0
                ],
                "translation": [
                  0.0,
                  0.0,
                  0.0
                ]
              },
              "value": "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}"
            }
          }
        ],
        "theme": "Chalkboard"
      },
      "editor_state": {
        "step": "One",
        "steps_completed": [
          "One"
        ]
      },
      "letters": [
        "Dalet",
        "Gimel"
      ],
      "mode": "WordBuilder",
      "play_settings": {
        "allow_skip": true,
        "balloon_speed": "Slow",
        "blend_slider": true,
        "play_sounds": true,
        "play_words": true,
        "rounds": 5,
        "show_english": true,
        "time_limit": 30,
        "tricky": true,
        "tries": 3
      },
      "sounds": [
        {
          "letter": "Dalet",
          "vowel": "Kamatz"
        }
      ],
      "vowels": [
        "Kamatz"
      ],
      "words": [
        {
          "audio": null,
          "id": "00000000-0000-4000-8000-000000000091",
          "image": null,
          "meaning": "fish",
          "parts": [
            {
              "sound": {
                "letter": "Dalet",
                "vowel": "Kamatz"
              },
              "text": "דָּ"
            },
            {
              "sound": {
                "letter": "Gimel",
                "vowel": null
              },
              "text": "ג"
            }
          ],
          "text": "דָּג"
        }
      ]
    }
  }
} satisfies Body;

export const bodyCardQuiz = {
  "cardQuiz": {
    "content": {
      "base": {
        "background": {
          "Color": {
            "a": 255,
            "b": 30,
            "g": 20,
            "r": 10
          }
        },
        "editor_state": {
          "step": "One",
          "steps_completed": [
            "One"
          ]
        },
        "feedback": {
          "audio": null,
          "text": null
        },
        "instructions": {
          "audio": {
            "id": "00000000-0000-4000-8000-0000000000a1",
            "lib": "User"
          },
          "text": "Find the pairs"
        },
        "mode": "Riddles",
        "pairs": [
          [
            {
              "audio": {
                "id": "00000000-0000-4000-8000-0000000000a1",
                "lib": "User"
              },
              "card_content": {
                "Text": "shalom"
              }
            },
            {
              "audio": null,
              "card_content": {
                "Image": {
                  "id": "00000000-0000-4000-8000-00000000001a",
                  "kind": "gif",
                  "lib": "Global"
                }
              }
            }
          ]
        ],
        "theme": "Chalkboard"
      },
      "player_settings": {
        "n_choices": 3,
        "n_rounds": 3,
        "swap": false,
        "time_limit": null
      }
    }
  }
} satisfies Body;

export const bodyCover = {
  "cover": {
    "content": {
      "audio": null,
      "base": {
        "backgrounds": {
          "layer_1": {
            "Image": {
              "id": "00000000-0000-4000-8000-00000000001a",
              "kind": "gif",
              "lib": "Global"
            }
          },
          "layer_2": null
        },
        "feedback": {
          "audio": null,
          "text": null
        },
        "instructions": {
          "audio": {
            "id": "00000000-0000-4000-8000-0000000000a1",
            "lib": "User"
          },
          "text": "Look closely"
        },
        "stickers": [
          {
            "Text": {
              "hidden": null,
              "hover_animation": null,
              "transform": {
                "origin": [
                  0.0,
                  0.0,
                  0.0
                ],
                "rotation": [
                  0.0,
                  0.0,
                  0.0,
                  1.0
                ],
                "scale": [
                  1.0,
                  1.0,
                  1.0
                ],
                "translation": [
                  0.0,
                  0.0,
                  0.0
                ]
              },
              "value": "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}"
            }
          },
          {
            "Text": {
              "hidden": {
                "OnClick": "FadeInTop"
              },
              "hover_animation": "Grow",
              "transform": {
                "origin": [
                  0.0,
                  0.0,
                  0.0
                ],
                "rotation": [
                  0.0,
                  0.0,
                  0.0,
                  1.0
                ],
                "scale": [
                  1.0,
                  1.0,
                  1.0
                ],
                "translation": [
                  0.0,
                  0.0,
                  0.0
                ]
              },
              "value": "{\"version\":\"0.1.0\",\"content\":[]}"
            }
          }
        ],
        "theme": "Chalkboard"
      },
      "editor_state": {
        "step": "One",
        "steps_completed": [
          "One"
        ]
      },
      "play_settings": {
        "next": "Auto"
      }
    }
  }
} satisfies Body;

export const bodyDigSite = {
  "digSite": {
    "content": {
      "artifacts": [
        {
          "audio": null,
          "id": "00000000-0000-4000-8000-0000000000d1",
          "image": null,
          "info": "A scarab is a beetle.",
          "model": "scarab",
          "name": "Scarab"
        },
        {
          "audio": {
            "id": "00000000-0000-4000-8000-0000000000a1",
            "lib": "User"
          },
          "id": "00000000-0000-4000-8000-0000000000d2",
          "image": {
            "id": "00000000-0000-4000-8000-00000000001a",
            "kind": "gif",
            "lib": "Global"
          },
          "info": "",
          "model": null,
          "name": "Boat"
        }
      ],
      "editor_state": {
        "step": "One",
        "steps_completed": [
          "One"
        ]
      },
      "instructions": {
        "audio": {
          "id": "00000000-0000-4000-8000-0000000000a1",
          "lib": "User"
        },
        "text": "Find everything"
      },
      "period": {
        "dates": "About 3100 to 30 BCE",
        "landscape": "Desert",
        "location": "The Nile valley",
        "name": "Ancient Egypt"
      },
      "play_settings": {
        "artifacts_per_round": 2,
        "grid_size": 3,
        "listen_to_end": false,
        "show_text": false
      },
      "starter": "AncientEgypt",
      "theme": "Chalkboard"
    }
  }
} satisfies Body;

export const bodyDragDrop = {
  "dragDrop": {
    "content": {
      "backgrounds": {
        "layer_1": null,
        "layer_2": null
      },
      "editor_state": {
        "step": "One",
        "steps_completed": [
          "One"
        ]
      },
      "feedback": {
        "audio": null,
        "text": null
      },
      "instructions": {
        "audio": {
          "id": "00000000-0000-4000-8000-0000000000a1",
          "lib": "User"
        },
        "text": "Drag the words"
      },
      "items": [
        {
          "kind": "Static",
          "sticker": {
            "Text": {
              "hidden": null,
              "hover_animation": null,
              "transform": {
                "origin": [
                  0.0,
                  0.0,
                  0.0
                ],
                "rotation": [
                  0.0,
                  0.0,
                  0.0,
                  1.0
                ],
                "scale": [
                  1.0,
                  1.0,
                  1.0
                ],
                "translation": [
                  0.0,
                  0.0,
                  0.0
                ]
              },
              "value": "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}"
            }
          }
        },
        {
          "kind": {
            "Interactive": {
              "audio": {
                "id": "00000000-0000-4000-8000-0000000000a1",
                "lib": "User"
              },
              "target_transform": {
                "origin": [
                  0.0,
                  0.0,
                  0.0
                ],
                "rotation": [
                  0.0,
                  0.0,
                  0.0,
                  1.0
                ],
                "scale": [
                  1.0,
                  1.0,
                  1.0
                ],
                "translation": [
                  0.0,
                  0.0,
                  0.0
                ]
              }
            }
          },
          "sticker": {
            "Text": {
              "hidden": {
                "OnClick": "FadeInTop"
              },
              "hover_animation": "Grow",
              "transform": {
                "origin": [
                  0.0,
                  0.0,
                  0.0
                ],
                "rotation": [
                  0.0,
                  0.0,
                  0.0,
                  1.0
                ],
                "scale": [
                  1.0,
                  1.0,
                  1.0
                ],
                "translation": [
                  0.0,
                  0.0,
                  0.0
                ]
              },
              "value": "{\"version\":\"0.1.0\",\"content\":[]}"
            }
          }
        }
      ],
      "mode": "SettingTable",
      "play_settings": {
        "hint": "None",
        "time_limit": null
      },
      "target_areas": [
        {
          "trace": {
            "audio": {
              "id": "00000000-0000-4000-8000-0000000000a1",
              "lib": "User"
            },
            "kind": "Correct",
            "shape": {
              "Rect": [
                0.25,
                0.5
              ]
            },
            "text": "door",
            "transform": {
              "origin": [
                0.0,
                0.0,
                0.0
              ],
              "rotation": [
                0.0,
                0.0,
                0.0,
                1.0
              ],
              "scale": [
                1.0,
                1.0,
                1.0
              ],
              "translation": [
                0.0,
                0.0,
                0.0
              ]
            }
          }
        }
      ],
      "theme": "Chalkboard"
    }
  }
} satisfies Body;

export const bodyEmbed = {
  "embed": {
    "content": {
      "base": {
        "backgrounds": {
          "layer_1": {
            "Image": {
              "id": "00000000-0000-4000-8000-00000000001a",
              "kind": "gif",
              "lib": "Global"
            }
          },
          "layer_2": null
        },
        "feedback": {
          "audio": null,
          "text": null
        },
        "instructions": {
          "audio": {
            "id": "00000000-0000-4000-8000-0000000000a1",
            "lib": "User"
          },
          "text": "Look closely"
        },
        "stickers": [
          {
            "Text": {
              "hidden": null,
              "hover_animation": null,
              "transform": {
                "origin": [
                  0.0,
                  0.0,
                  0.0
                ],
                "rotation": [
                  0.0,
                  0.0,
                  0.0,
                  1.0
                ],
                "scale": [
                  1.0,
                  1.0,
                  1.0
                ],
                "translation": [
                  0.0,
                  0.0,
                  0.0
                ]
              },
              "value": "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}"
            }
          },
          {
            "Text": {
              "hidden": {
                "OnClick": "FadeInTop"
              },
              "hover_animation": "Grow",
              "transform": {
                "origin": [
                  0.0,
                  0.0,
                  0.0
                ],
                "rotation": [
                  0.0,
                  0.0,
                  0.0,
                  1.0
                ],
                "scale": [
                  1.0,
                  1.0,
                  1.0
                ],
                "translation": [
                  0.0,
                  0.0,
                  0.0
                ]
              },
              "value": "{\"version\":\"0.1.0\",\"content\":[]}"
            }
          }
        ],
        "theme": "Chalkboard"
      },
      "editor_state": {
        "step": "One",
        "steps_completed": [
          "One"
        ]
      },
      "mode": "Quiz"
    }
  }
} satisfies Body;

export const bodyFindAnswer = {
  "findAnswer": {
    "content": {
      "base": {
        "backgrounds": {
          "layer_1": {
            "Image": {
              "id": "00000000-0000-4000-8000-00000000001a",
              "kind": "gif",
              "lib": "Global"
            }
          },
          "layer_2": null
        },
        "feedback": {
          "audio": null,
          "text": null
        },
        "instructions": {
          "audio": {
            "id": "00000000-0000-4000-8000-0000000000a1",
            "lib": "User"
          },
          "text": "Look closely"
        },
        "stickers": [
          {
            "Text": {
              "hidden": null,
              "hover_animation": null,
              "transform": {
                "origin": [
                  0.0,
                  0.0,
                  0.0
                ],
                "rotation": [
                  0.0,
                  0.0,
                  0.0,
                  1.0
                ],
                "scale": [
                  1.0,
                  1.0,
                  1.0
                ],
                "translation": [
                  0.0,
                  0.0,
                  0.0
                ]
              },
              "value": "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}"
            }
          },
          {
            "Text": {
              "hidden": null,
              "hover_animation": null,
              "transform": {
                "origin": [
                  0.0,
                  0.0,
                  0.0
                ],
                "rotation": [
                  0.0,
                  0.0,
                  0.0,
                  1.0
                ],
                "scale": [
                  1.0,
                  1.0,
                  1.0
                ],
                "translation": [
                  0.0,
                  -0.35,
                  0.0
                ]
              },
              "value": "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Questions appear here / שאלות מופיעות כאן\",\"element\":\"P2\"}]}]}"
            }
          },
          {
            "Text": {
              "hidden": {
                "OnClick": "FadeInTop"
              },
              "hover_animation": "Grow",
              "transform": {
                "origin": [
                  0.0,
                  0.0,
                  0.0
                ],
                "rotation": [
                  0.0,
                  0.0,
                  0.0,
                  1.0
                ],
                "scale": [
                  1.0,
                  1.0,
                  1.0
                ],
                "translation": [
                  0.0,
                  0.0,
                  0.0
                ]
              },
              "value": "{\"version\":\"0.1.0\",\"content\":[]}"
            }
          }
        ],
        "theme": "Chalkboard"
      },
      "editor_state": {
        "step": "One",
        "steps_completed": [
          "One"
        ]
      },
      "mode": "MultipleChoice",
      "play_settings": {
        "n_attempts": 3,
        "ordering": "InOrder",
        "time_limit": null
      },
      "question_field": {
        "Text": 1
      },
      "questions": [
        {
          "correct_audio": null,
          "incorrect_audio": null,
          "question_audio": {
            "id": "00000000-0000-4000-8000-0000000000a1",
            "lib": "User"
          },
          "question_text": "Where is the door?",
          "title": "Q1",
          "traces": [
            {
              "audio": {
                "id": "00000000-0000-4000-8000-0000000000a1",
                "lib": "User"
              },
              "kind": "Correct",
              "shape": {
                "Rect": [
                  0.25,
                  0.5
                ]
              },
              "text": "door",
              "transform": {
                "origin": [
                  0.0,
                  0.0,
                  0.0
                ],
                "rotation": [
                  0.0,
                  0.0,
                  0.0,
                  1.0
                ],
                "scale": [
                  1.0,
                  1.0,
                  1.0
                ],
                "translation": [
                  0.0,
                  0.0,
                  0.0
                ]
              }
            }
          ]
        }
      ]
    }
  }
} satisfies Body;

export const bodyFlashcards = {
  "flashcards": {
    "content": {
      "base": {
        "background": {
          "Color": {
            "a": 255,
            "b": 30,
            "g": 20,
            "r": 10
          }
        },
        "editor_state": {
          "step": "One",
          "steps_completed": [
            "One"
          ]
        },
        "feedback": {
          "audio": null,
          "text": null
        },
        "instructions": {
          "audio": {
            "id": "00000000-0000-4000-8000-0000000000a1",
            "lib": "User"
          },
          "text": "Find the pairs"
        },
        "mode": "Translate",
        "pairs": [
          [
            {
              "audio": {
                "id": "00000000-0000-4000-8000-0000000000a1",
                "lib": "User"
              },
              "card_content": {
                "Text": "shalom"
              }
            },
            {
              "audio": null,
              "card_content": {
                "Image": {
                  "id": "00000000-0000-4000-8000-00000000001a",
                  "kind": "gif",
                  "lib": "Global"
                }
              }
            }
          ]
        ],
        "theme": "Chalkboard"
      },
      "player_settings": {
        "display_mode": "Double",
        "swap": false,
        "view_pairs": null
      }
    }
  }
} satisfies Body;

export const bodyHtmlPackage = {
  "htmlPackage": {
    "content": {
      "editor_state": {
        "step": "One",
        "steps_completed": [
          "One"
        ]
      },
      "instructions": {
        "audio": null,
        "text": "Find the way out"
      },
      "package": {
        "id": "00000000-0000-4000-8000-00000000006a",
        "name": "Maze"
      },
      "theme": "Chalkboard",
      "upload": "00000000-0000-4000-8000-00000000006b"
    }
  }
} satisfies Body;

export const bodyLegacy = {
  "legacy": {
    "game_id": "web-stories-1",
    "slide_id": "0"
  }
} satisfies Body;

export const bodyMatching = {
  "matching": {
    "content": {
      "base": {
        "background": {
          "Color": {
            "a": 255,
            "b": 30,
            "g": 20,
            "r": 10
          }
        },
        "editor_state": {
          "step": "One",
          "steps_completed": [
            "One"
          ]
        },
        "feedback": {
          "audio": null,
          "text": null
        },
        "instructions": {
          "audio": {
            "id": "00000000-0000-4000-8000-0000000000a1",
            "lib": "User"
          },
          "text": "Find the pairs"
        },
        "mode": "WordsAndImages",
        "pairs": [
          [
            {
              "audio": {
                "id": "00000000-0000-4000-8000-0000000000a1",
                "lib": "User"
              },
              "card_content": {
                "Text": "shalom"
              }
            },
            {
              "audio": null,
              "card_content": {
                "Image": {
                  "id": "00000000-0000-4000-8000-00000000001a",
                  "kind": "gif",
                  "lib": "Global"
                }
              }
            }
          ]
        ],
        "theme": "Chalkboard"
      },
      "player_settings": {
        "n_choices": 3,
        "n_rounds": 1,
        "swap": false,
        "time_limit": null
      }
    }
  }
} satisfies Body;

export const bodyMemory = {
  "memoryGame": {
    "content": {
      "base": {
        "background": {
          "Color": {
            "a": 255,
            "b": 30,
            "g": 20,
            "r": 10
          }
        },
        "editor_state": {
          "step": "One",
          "steps_completed": [
            "One"
          ]
        },
        "feedback": {
          "audio": null,
          "text": null
        },
        "instructions": {
          "audio": {
            "id": "00000000-0000-4000-8000-0000000000a1",
            "lib": "User"
          },
          "text": "Find the pairs"
        },
        "mode": "Duplicate",
        "pairs": [
          [
            {
              "audio": {
                "id": "00000000-0000-4000-8000-0000000000a1",
                "lib": "User"
              },
              "card_content": {
                "Text": "shalom"
              }
            },
            {
              "audio": null,
              "card_content": {
                "Image": {
                  "id": "00000000-0000-4000-8000-00000000001a",
                  "kind": "gif",
                  "lib": "Global"
                }
              }
            }
          ]
        ],
        "theme": "Chalkboard"
      },
      "player_settings": {
        "pairs_to_display": null,
        "time_limit": null
      }
    }
  }
} satisfies Body;

export const bodyPoster = {
  "poster": {
    "content": {
      "audio": null,
      "base": {
        "backgrounds": {
          "layer_1": {
            "Image": {
              "id": "00000000-0000-4000-8000-00000000001a",
              "kind": "gif",
              "lib": "Global"
            }
          },
          "layer_2": null
        },
        "feedback": {
          "audio": null,
          "text": null
        },
        "instructions": {
          "audio": {
            "id": "00000000-0000-4000-8000-0000000000a1",
            "lib": "User"
          },
          "text": "Look closely"
        },
        "stickers": [
          {
            "Text": {
              "hidden": null,
              "hover_animation": null,
              "transform": {
                "origin": [
                  0.0,
                  0.0,
                  0.0
                ],
                "rotation": [
                  0.0,
                  0.0,
                  0.0,
                  1.0
                ],
                "scale": [
                  1.0,
                  1.0,
                  1.0
                ],
                "translation": [
                  0.0,
                  0.0,
                  0.0
                ]
              },
              "value": "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}"
            }
          },
          {
            "Text": {
              "hidden": {
                "OnClick": "FadeInTop"
              },
              "hover_animation": "Grow",
              "transform": {
                "origin": [
                  0.0,
                  0.0,
                  0.0
                ],
                "rotation": [
                  0.0,
                  0.0,
                  0.0,
                  1.0
                ],
                "scale": [
                  1.0,
                  1.0,
                  1.0
                ],
                "translation": [
                  0.0,
                  0.0,
                  0.0
                ]
              },
              "value": "{\"version\":\"0.1.0\",\"content\":[]}"
            }
          }
        ],
        "theme": "Chalkboard"
      },
      "editor_state": {
        "step": "One",
        "steps_completed": [
          "One"
        ]
      },
      "mode": "Poster",
      "play_settings": {
        "next": "ClickNext"
      }
    }
  }
} satisfies Body;

export const bodyResourceCover = {
  "resourceCover": {
    "content": {
      "base": {
        "backgrounds": {
          "layer_1": {
            "Image": {
              "id": "00000000-0000-4000-8000-00000000001a",
              "kind": "gif",
              "lib": "Global"
            }
          },
          "layer_2": null
        },
        "feedback": {
          "audio": null,
          "text": null
        },
        "instructions": {
          "audio": {
            "id": "00000000-0000-4000-8000-0000000000a1",
            "lib": "User"
          },
          "text": "Look closely"
        },
        "stickers": [
          {
            "Text": {
              "hidden": null,
              "hover_animation": null,
              "transform": {
                "origin": [
                  0.0,
                  0.0,
                  0.0
                ],
                "rotation": [
                  0.0,
                  0.0,
                  0.0,
                  1.0
                ],
                "scale": [
                  1.0,
                  1.0,
                  1.0
                ],
                "translation": [
                  0.0,
                  0.0,
                  0.0
                ]
              },
              "value": "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}"
            }
          },
          {
            "Text": {
              "hidden": {
                "OnClick": "FadeInTop"
              },
              "hover_animation": "Grow",
              "transform": {
                "origin": [
                  0.0,
                  0.0,
                  0.0
                ],
                "rotation": [
                  0.0,
                  0.0,
                  0.0,
                  1.0
                ],
                "scale": [
                  1.0,
                  1.0,
                  1.0
                ],
                "translation": [
                  0.0,
                  0.0,
                  0.0
                ]
              },
              "value": "{\"version\":\"0.1.0\",\"content\":[]}"
            }
          }
        ],
        "theme": "Chalkboard"
      },
      "editor_state": {
        "step": "One",
        "steps_completed": [
          "One"
        ]
      }
    }
  }
} satisfies Body;

export const bodySayIt = {
  "sayIt": {
    "content": {
      "backgrounds": {
        "layer_1": {
          "Color": null
        },
        "layer_2": {
          "Image": {
            "id": "00000000-0000-4000-8000-00000000001a",
            "kind": "gif",
            "lib": "Global"
          }
        }
      },
      "editor_state": {
        "step": "One",
        "steps_completed": [
          "One"
        ]
      },
      "instructions": {
        "audio": {
          "id": "00000000-0000-4000-8000-0000000000a1",
          "lib": "User"
        },
        "text": "Listen and say it"
      },
      "items": [
        {
          "audio": {
            "id": "00000000-0000-4000-8000-0000000000a1",
            "lib": "User"
          },
          "id": "00000000-0000-4000-8000-0000000005a1",
          "text": "שַׁבָּת שָׁלוֹם",
          "transliteration": "Shabbos sholom"
        },
        {
          "audio": null,
          "id": "00000000-0000-4000-8000-0000000005a2",
          "text": "Good morning",
          "transliteration": ""
        }
      ],
      "not_yet": {
        "audio": {
          "id": "00000000-0000-4000-8000-0000000000a1",
          "lib": "User"
        },
        "text": "Once more"
      },
      "passed": {
        "audio": {
          "id": "00000000-0000-4000-8000-0000000000a1",
          "lib": "User"
        },
        "text": "Yes!"
      },
      "play_settings": {
        "counts_in_score": false,
        "pass_mark": null,
        "tries": 1
      },
      "pronunciation": "Ashkenazi",
      "theme": "Chalkboard",
      "unit": "Sentences"
    }
  }
} satisfies Body;

export const bodyShoreshWheel = {
  "shoreshWheel": {
    "content": {
      "base": {
        "backgrounds": {
          "layer_1": null,
          "layer_2": null
        },
        "feedback": {
          "audio": null,
          "text": null
        },
        "instructions": {
          "audio": {
            "id": "00000000-0000-4000-8000-0000000000a1",
            "lib": "User"
          },
          "text": "Make each verb"
        },
        "stickers": [
          {
            "Text": {
              "hidden": null,
              "hover_animation": null,
              "transform": {
                "origin": [
                  0.0,
                  0.0,
                  0.0
                ],
                "rotation": [
                  0.0,
                  0.0,
                  0.0,
                  1.0
                ],
                "scale": [
                  1.0,
                  1.0,
                  1.0
                ],
                "translation": [
                  0.0,
                  0.0,
                  0.0
                ]
              },
              "value": "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}"
            }
          }
        ],
        "theme": "Chalkboard"
      },
      "binyanim": [
        "Paal",
        "Hifil"
      ],
      "editor_state": {
        "step": "One",
        "steps_completed": [
          "One"
        ]
      },
      "mode": "MakeTheVerb",
      "play_settings": {
        "rounds": 5,
        "show_english": true,
        "tries": null
      },
      "roots": [
        "כתב"
      ],
      "tenses": [
        "Past",
        "ActionNoun"
      ]
    }
  }
} satisfies Body;

export const bodyTappingBoard = {
  "tappingBoard": {
    "content": {
      "base": {
        "backgrounds": {
          "layer_1": {
            "Image": {
              "id": "00000000-0000-4000-8000-00000000001a",
              "kind": "gif",
              "lib": "Global"
            }
          },
          "layer_2": null
        },
        "feedback": {
          "audio": null,
          "text": null
        },
        "instructions": {
          "audio": {
            "id": "00000000-0000-4000-8000-0000000000a1",
            "lib": "User"
          },
          "text": "Look closely"
        },
        "stickers": [
          {
            "Text": {
              "hidden": null,
              "hover_animation": null,
              "transform": {
                "origin": [
                  0.0,
                  0.0,
                  0.0
                ],
                "rotation": [
                  0.0,
                  0.0,
                  0.0,
                  1.0
                ],
                "scale": [
                  1.0,
                  1.0,
                  1.0
                ],
                "translation": [
                  0.0,
                  0.0,
                  0.0
                ]
              },
              "value": "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}"
            }
          },
          {
            "Text": {
              "hidden": {
                "OnClick": "FadeInTop"
              },
              "hover_animation": "Grow",
              "transform": {
                "origin": [
                  0.0,
                  0.0,
                  0.0
                ],
                "rotation": [
                  0.0,
                  0.0,
                  0.0,
                  1.0
                ],
                "scale": [
                  1.0,
                  1.0,
                  1.0
                ],
                "translation": [
                  0.0,
                  0.0,
                  0.0
                ]
              },
              "value": "{\"version\":\"0.1.0\",\"content\":[]}"
            }
          }
        ],
        "theme": "Chalkboard"
      },
      "editor_state": {
        "step": "One",
        "steps_completed": [
          "One"
        ]
      },
      "mode": "Words",
      "play_settings": {
        "hint": "None",
        "next": "Continue"
      },
      "traces": [
        {
          "audio": {
            "id": "00000000-0000-4000-8000-0000000000a1",
            "lib": "User"
          },
          "kind": "Correct",
          "shape": {
            "Rect": [
              0.25,
              0.5
            ]
          },
          "text": "door",
          "transform": {
            "origin": [
              0.0,
              0.0,
              0.0
            ],
            "rotation": [
              0.0,
              0.0,
              0.0,
              1.0
            ],
            "scale": [
              1.0,
              1.0,
              1.0
            ],
            "translation": [
              0.0,
              0.0,
              0.0
            ]
          }
        }
      ]
    }
  }
} satisfies Body;

export const bodyTracing = {
  "tracing": {
    "content": {
      "base": {
        "backgrounds": {
          "layer_1": {
            "Image": {
              "id": "00000000-0000-4000-8000-00000000001a",
              "kind": "gif",
              "lib": "Global"
            }
          },
          "layer_2": null
        },
        "feedback": {
          "audio": null,
          "text": null
        },
        "instructions": {
          "audio": {
            "id": "00000000-0000-4000-8000-0000000000a1",
            "lib": "User"
          },
          "text": "Look closely"
        },
        "stickers": [
          {
            "Text": {
              "hidden": null,
              "hover_animation": null,
              "transform": {
                "origin": [
                  0.0,
                  0.0,
                  0.0
                ],
                "rotation": [
                  0.0,
                  0.0,
                  0.0,
                  1.0
                ],
                "scale": [
                  1.0,
                  1.0,
                  1.0
                ],
                "translation": [
                  0.0,
                  0.0,
                  0.0
                ]
              },
              "value": "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}"
            }
          },
          {
            "Text": {
              "hidden": {
                "OnClick": "FadeInTop"
              },
              "hover_animation": "Grow",
              "transform": {
                "origin": [
                  0.0,
                  0.0,
                  0.0
                ],
                "rotation": [
                  0.0,
                  0.0,
                  0.0,
                  1.0
                ],
                "scale": [
                  1.0,
                  1.0,
                  1.0
                ],
                "translation": [
                  0.0,
                  0.0,
                  0.0
                ]
              },
              "value": "{\"version\":\"0.1.0\",\"content\":[]}"
            }
          }
        ],
        "theme": "Chalkboard"
      },
      "editor_state": {
        "step": "One",
        "steps_completed": [
          "One"
        ]
      },
      "items": [
        {
          "audio": {
            "id": "00000000-0000-4000-8000-0000000000a1",
            "lib": "User"
          },
          "guide": {
            "Outline": "M 380 380 L 620 380 L 620 780 L 380 780 Z"
          },
          "id": "00000000-0000-4000-8000-00000000071a",
          "label": "а",
          "lane_width": 120.5,
          "strokes": [
            {
              "path": "M 600 400 C 450 350 350 500 400 700 Q 500 800 600 700"
            },
            {
              "path": "M 600 400 L 600 780"
            }
          ]
        },
        {
          "audio": null,
          "guide": {
            "Image": {
              "id": "00000000-0000-4000-8000-00000000001a",
              "kind": "gif",
              "lib": "Global"
            }
          },
          "id": "00000000-0000-4000-8000-00000000071b",
          "label": "б",
          "lane_width": 160.0,
          "strokes": [
            {
              "path": "M 650 200 L 400 300 L 400 780"
            }
          ]
        }
      ],
      "play_settings": {
        "attempts": {
          "Limited": 3
        },
        "out_of_order": "ContinueLosePoints",
        "passing_score": 85,
        "show_score": false,
        "show_start": false,
        "strictness": "Strict",
        "student_picks_color": false,
        "unlock_cursors": false
      },
      "selection": {
        "Range": {
          "from": "а",
          "to": "б"
        }
      },
      "source": {
        "SharedAlphabet": {
          "case": "Lower",
          "id": "00000000-0000-4000-8000-0000000000ab"
        }
      }
    }
  }
} satisfies Body;

export const bodyVideo = {
  "video": {
    "content": {
      "base": {
        "backgrounds": {
          "layer_1": {
            "Image": {
              "id": "00000000-0000-4000-8000-00000000001a",
              "kind": "gif",
              "lib": "Global"
            }
          },
          "layer_2": null
        },
        "feedback": {
          "audio": null,
          "text": null
        },
        "instructions": {
          "audio": {
            "id": "00000000-0000-4000-8000-0000000000a1",
            "lib": "User"
          },
          "text": "Look closely"
        },
        "stickers": [
          {
            "Text": {
              "hidden": null,
              "hover_animation": null,
              "transform": {
                "origin": [
                  0.0,
                  0.0,
                  0.0
                ],
                "rotation": [
                  0.0,
                  0.0,
                  0.0,
                  1.0
                ],
                "scale": [
                  1.0,
                  1.0,
                  1.0
                ],
                "translation": [
                  0.0,
                  0.0,
                  0.0
                ]
              },
              "value": "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}"
            }
          },
          {
            "Text": {
              "hidden": {
                "OnClick": "FadeInTop"
              },
              "hover_animation": "Grow",
              "transform": {
                "origin": [
                  0.0,
                  0.0,
                  0.0
                ],
                "rotation": [
                  0.0,
                  0.0,
                  0.0,
                  1.0
                ],
                "scale": [
                  1.0,
                  1.0,
                  1.0
                ],
                "translation": [
                  0.0,
                  0.0,
                  0.0
                ]
              },
              "value": "{\"version\":\"0.1.0\",\"content\":[]}"
            }
          },
          {
            "Embed": {
              "host": {
                "Youtube": {
                  "autoplay": false,
                  "captions": false,
                  "done_action": null,
                  "end_at": null,
                  "muted": false,
                  "start_at": null,
                  "url": "dQw4w9WgXcQ"
                }
              },
              "transform": {
                "origin": [
                  0.0,
                  0.0,
                  0.0
                ],
                "rotation": [
                  0.0,
                  0.0,
                  0.0,
                  1.0
                ],
                "scale": [
                  1.0,
                  1.0,
                  1.0
                ],
                "translation": [
                  0.0,
                  0.0,
                  0.0
                ]
              }
            }
          }
        ],
        "theme": "Chalkboard"
      },
      "editor_state": {
        "step": "One",
        "steps_completed": [
          "One"
        ]
      },
      "mode": "Introduction"
    }
  }
} satisfies Body;

export const bodyWordPuzzles = {
  "wordPuzzles": {
    "content": {
      "base": {
        "backgrounds": {
          "layer_1": null,
          "layer_2": null
        },
        "feedback": {
          "audio": null,
          "text": null
        },
        "instructions": {
          "audio": {
            "id": "00000000-0000-4000-8000-0000000000a1",
            "lib": "User"
          },
          "text": "Solve the Animals crossword"
        },
        "stickers": [
          {
            "Text": {
              "hidden": null,
              "hover_animation": null,
              "transform": {
                "origin": [
                  0.0,
                  0.0,
                  0.0
                ],
                "rotation": [
                  0.0,
                  0.0,
                  0.0,
                  1.0
                ],
                "scale": [
                  1.0,
                  1.0,
                  1.0
                ],
                "translation": [
                  0.0,
                  0.0,
                  0.0
                ]
              },
              "value": "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}"
            }
          }
        ],
        "theme": "Chalkboard"
      },
      "crossword": {
        "cols": 5,
        "entries": [
          {
            "across": false,
            "col": 0,
            "number": 1,
            "row": 0,
            "word_id": "00000000-0000-4000-8000-0000000000b5"
          },
          {
            "across": false,
            "col": 3,
            "number": 2,
            "row": 1,
            "word_id": "00000000-0000-4000-8000-0000000000b3"
          },
          {
            "across": true,
            "col": 0,
            "number": 3,
            "row": 2,
            "word_id": "00000000-0000-4000-8000-0000000000b1"
          },
          {
            "across": true,
            "col": 1,
            "number": 4,
            "row": 5,
            "word_id": "00000000-0000-4000-8000-0000000000b4"
          }
        ],
        "rows": 6,
        "seed": 42,
        "unplaced": [
          "00000000-0000-4000-8000-0000000000b2"
        ]
      },
      "editor_state": {
        "step": "One",
        "steps_completed": [
          "One"
        ]
      },
      "mode": "Crossword",
      "play_settings": {
        "check_answers": "AsTheyType",
        "crossword_input": "LetterTiles",
        "directions": {
          "across": true,
          "backwards": true,
          "diagonal": true,
          "down": true
        },
        "hints": false,
        "play_word_sound": false,
        "show_score": false,
        "timer": {
          "CountDown": {
            "seconds": 240
          }
        },
        "word_list_shows": "Pictures"
      },
      "topic": {
        "age": "Ages10To13",
        "language": "English",
        "text": "Animals"
      },
      "word_search": {
        "cells": [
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
          "B"
        ],
        "grid_size": {
          "Fixed": 8
        },
        "placements": [
          {
            "col": 7,
            "dir": "Down",
            "row": 0,
            "word_id": "00000000-0000-4000-8000-0000000000b1"
          },
          {
            "col": 0,
            "dir": "Across",
            "row": 0,
            "word_id": "00000000-0000-4000-8000-0000000000b2"
          },
          {
            "col": 0,
            "dir": "DiagonalDown",
            "row": 1,
            "word_id": "00000000-0000-4000-8000-0000000000b3"
          },
          {
            "col": 7,
            "dir": "AcrossBack",
            "row": 7,
            "word_id": "00000000-0000-4000-8000-0000000000b4"
          },
          {
            "col": 0,
            "dir": "DiagonalUp",
            "row": 6,
            "word_id": "00000000-0000-4000-8000-0000000000b5"
          }
        ],
        "seed": 3735928559,
        "size": 8
      },
      "words": [
        {
          "audio": {
            "id": "00000000-0000-4000-8000-0000000000a1",
            "lib": "User"
          },
          "clue": {
            "audio": null,
            "image": null,
            "origin": "Suggested",
            "text": "A big striped cat"
          },
          "id": "00000000-0000-4000-8000-0000000000b1",
          "image": {
            "id": "00000000-0000-4000-8000-00000000001a",
            "kind": "gif",
            "lib": "Global"
          },
          "origin": "Suggested",
          "text": "Tiger"
        },
        {
          "audio": null,
          "clue": {
            "audio": null,
            "image": null,
            "origin": "Suggested",
            "text": "It has a mane"
          },
          "id": "00000000-0000-4000-8000-0000000000b2",
          "image": null,
          "origin": "Suggested",
          "text": "Lion"
        },
        {
          "audio": null,
          "clue": {
            "audio": null,
            "image": null,
            "origin": "Teacher",
            "text": "A striped horse"
          },
          "id": "00000000-0000-4000-8000-0000000000b3",
          "image": null,
          "origin": "Teacher",
          "text": "Zebra"
        },
        {
          "audio": null,
          "clue": {
            "audio": null,
            "image": null,
            "origin": "Teacher",
            "text": "It sleeps all winter"
          },
          "id": "00000000-0000-4000-8000-0000000000b4",
          "image": null,
          "origin": "Teacher",
          "text": "Bear"
        },
        {
          "audio": null,
          "clue": {
            "audio": {
              "id": "00000000-0000-4000-8000-0000000000a1",
              "lib": "User"
            },
            "image": {
              "id": "00000000-0000-4000-8000-00000000001a",
              "kind": "gif",
              "lib": "Global"
            },
            "origin": "Teacher",
            "text": ""
          },
          "id": "00000000-0000-4000-8000-0000000000b5",
          "image": null,
          "origin": "Teacher",
          "text": "Ant"
        }
      ]
    }
  }
} satisfies Body;

export const card = {
  "audio": {
    "id": "00000000-0000-4000-8000-0000000000a1",
    "lib": "User"
  },
  "card_content": {
    "Text": "shalom"
  }
} satisfies CardsCard;

/** Accepted on input only; see fixtures/card-legacy-input.json for what the backend reads. */
export const cardLegacyInput = {
  "Text": "shalom"
} satisfies CardContent;

export const cardsMode = "WordsAndImages" satisfies CardsMode;

export const classAgeRanges = [
  "upToSix",
  "sevenToNine",
  "tenAndOver"
] satisfies Array<ClassAgeRange>;

export const classCreateRequest = {
  "ageRange": "tenAndOver",
  "modules": null,
  "name": "Kita Alef",
  "students": [
    "Noa Barzilay"
  ]
} satisfies ClassCreateRequest;

export const classCreationListResponse = {
  "creations": [
    {
      "changed": true,
      "familyToken": null,
      "feedback": [
        {
          "comment": "",
          "createdAt": "2024-05-01T12:30:00Z",
          "id": "00000000-0000-4000-8000-0000000000fb",
          "sticker": "starWork"
        }
      ],
      "id": "00000000-0000-4000-8000-000000000003",
      "kind": "WordPuzzles",
      "shownAt": "2024-05-01T12:30:00Z",
      "state": "submitted",
      "studentId": "00000000-0000-4000-8000-00000000005d",
      "title": "My words"
    }
  ]
} satisfies ClassCreationListResponse;

export const classListResponse = {
  "classes": [
    {
      "ageRange": "upToSix",
      "archivedAt": null,
      "code": 4518,
      "createdAt": "2024-05-01T12:30:00Z",
      "id": "00000000-0000-4000-8000-000000000c1a",
      "name": "Kita Alef",
      "studentCount": 1
    }
  ]
} satisfies ClassListResponse;

export const classUpdateRequest = {
  "ageRange": null,
  "modules": [
    "Matching"
  ],
  "name": null
} satisfies ClassUpdateRequest;

export const classWithStudents = {
  "ageRange": "upToSix",
  "archivedAt": null,
  "code": 4518,
  "createdAt": "2024-05-01T12:30:00Z",
  "id": "00000000-0000-4000-8000-000000000c1a",
  "modules": [
    "Matching",
    "Memory",
    "Poster",
    "TappingBoard",
    "Tracing"
  ],
  "name": "Kita Alef",
  "studentCount": 1,
  "students": [
    {
      "cardToken": "card-token",
      "character": 2,
      "id": "00000000-0000-4000-8000-00000000005d",
      "name": "Noa Barzilay",
      "password": "0417"
    }
  ]
} satisfies Class;

export const configErrorJson = {
  "JsonPayloadError": {}
} satisfies ConfigError;

/** What a wasm-built client sent; the backend form ignores the extra field. */
export const configErrorJsonWasm = {
  "JsonPayloadError": {}
} satisfies ConfigError;

export const configErrorPath = {
  "PathError": {}
} satisfies ConfigError;

export const configErrorQuery = {
  "QueryPayloadError": {}
} satisfies ConfigError;

export const createResponse = {
  "id": "00000000-0000-4000-8000-000000000001"
} satisfies CreateResponse;

/** Accepted on input only; see fixtures/design-aliases-input.json for what the backend reads. */
export const designAliasesInput = [
  {
    "rect": [
      1.0,
      2.0
    ]
  },
  {
    "ellipse": [
      1.0,
      2.0
    ]
  },
  {
    "path": [
      [
        0.0,
        1.0
      ]
    ]
  },
  {
    "pathCommands": [
      [
        {
          "MoveTo": [
            0.0,
            0.0
          ]
        },
        true
      ]
    ]
  }
] satisfies Array<{ rect: [number, number] } | { ellipse: [number, number] } | { path: Array<[number, number]> } | { pathCommands: Array<[PathCommand, boolean]> }>;

/** Accepted on input only; see fixtures/design-embed-host-alias-input.json for what the backend reads. */
export const designEmbedHostAliasInput = {
  "youtube": {
    "autoplay": false,
    "captions": false,
    "done_action": null,
    "end_at": null,
    "muted": false,
    "start_at": null,
    "url": "dQw4w9WgXcQ"
  }
} satisfies { youtube: YoutubeEmbed };

/** Accepted on input only; see fixtures/design-sticker-aliases-input.json for what the backend reads. */
export const designStickerAliasesInput = [
  {
    "text": {
      "hidden": null,
      "hover_animation": null,
      "transform": {
        "origin": [
          0.0,
          0.0,
          0.0
        ],
        "rotation": [
          0.0,
          0.0,
          0.0,
          1.0
        ],
        "scale": [
          1.0,
          1.0,
          1.0
        ],
        "translation": [
          0.0,
          0.0,
          0.0
        ]
      },
      "value": "x"
    }
  }
] satisfies Array<{ text: Text }>;

/** Accepted on input only; see fixtures/design-trace-kind-aliases-input.json for what the backend reads. */
export const designTraceKindAliasesInput = [
  "wrong",
  "correct",
  "regular"
] satisfies Array<"wrong" | "correct" | "regular">;

export const durationPublishIn = {
  "In": {
    "nanos": 5,
    "secs": 90
  }
} satisfies Publish;

export const emptyError = {} satisfies EmptyError;

export const entryCodeResponseClass = {
  "class": {
    "name": "Kita Alef",
    "students": [
      {
        "character": 2,
        "id": "00000000-0000-4000-8000-00000000005d",
        "name": "Noa B"
      }
    ]
  }
} satisfies EntryCodeResponse;

export const entryCodeResponsePlayCode = "playCode" satisfies EntryCodeResponse;

export const familyJig = {
  "firstName": "Noa",
  "id": "00000000-0000-4000-8000-000000000003",
  "instructions": {
    "audio": null,
    "text": "Find the words"
  },
  "playUrl": "https://example.org/asset/play/jig/1?is_student=true#pass=token",
  "title": "My words"
} satisfies FamilyJig;

export const feedbackStickers = [
  "loveIt",
  "starWork",
  "correct",
  "goodJob",
  "bravo",
  "keepWorking"
] satisfies Array<FeedbackSticker>;

export const flattenAssetId = {
  "displayName": "Worksheet",
  "jigId": "00000000-0000-4000-8000-000000000001",
  "link": "https://example.org/w.pdf",
  "resourceTypeId": "00000000-0000-4000-8000-000000000070"
} satisfies AdditionalResourceCreateRequest;

export const flattenOptionalAssetIdNone = {} satisfies AssetIdResource;

export const flattenOptionalAssetIdSome = {
  "courseId": "00000000-0000-4000-8000-00000000000c"
} satisfies AssetIdResource;

export const flattenPlansMap = {
  "individual-pro-monthly": "price_123"
} satisfies UpdateSubscriptionPlansRequest;

export const flattenSessionRegister = {
  "register": {
    "csrf": "csrf-token",
    "needs_email_verification": true,
    "oauth_profile": {
      "email": "a@example.org",
      "familyName": "B",
      "givenName": "A",
      "locale": null,
      "name": "A B",
      "profilePicture": null
    }
  }
} satisfies CreateSessionResponse;

export const givenJigListResponse = {
  "jigs": [
    {
      "code": 1234,
      "codeExpiresAt": "2024-05-01T12:30:00Z",
      "id": "00000000-0000-4000-8000-000000000091",
      "instructions": "Play twice",
      "instructionsAudio": "00000000-0000-4000-8000-0000000000a1",
      "jig": {
        "id": "00000000-0000-4000-8000-000000000001",
        "module": {
          "id": "00000000-0000-4000-8000-000000000002",
          "is_complete": true,
          "kind": "Memory",
          "stable_id": "00000000-0000-4000-8000-000000000004"
        }
      },
      "playedCount": 3,
      "title": "Animals"
    },
    {
      "code": null,
      "codeExpiresAt": null,
      "id": "00000000-0000-4000-8000-000000000092",
      "instructions": "",
      "instructionsAudio": null,
      "jig": null,
      "playedCount": 0,
      "title": "Gone"
    }
  ]
} satisfies GivenJigListResponse;

export const googleAddressLevel1 = "administrative_area_level_1" satisfies GoogleAddressType;

export const imageAiMessageResponse = {
  "run": {
    "assistant_text": "Done: the hat is blue.",
    "base_variation_id": "00000000-0000-4000-8000-0000000000e0",
    "cost_micro_usd": 62500,
    "created_at": "2024-05-01T12:30:00Z",
    "error": null,
    "finished_at": "2024-05-01T12:30:00Z",
    "had_mask": true,
    "id": "00000000-0000-4000-8000-0000000000f1",
    "message": "Make the hat blue",
    "result_variation_ids": [
      "00000000-0000-4000-8000-0000000000e1"
    ],
    "service_calls": [
      {
        "cost_micro_usd": 50000,
        "operation": "edit",
        "prompt": "Change the hat to blue",
        "service": "gemini",
        "summary": "Gemini: edit from Source · 2K · 1 result · $0.05"
      }
    ],
    "service_cost_micro_usd": 50000,
    "status": "Done",
    "status_text": null
  },
  "session": {
    "created_at": "2024-05-01T12:30:00Z",
    "current_variation_id": "00000000-0000-4000-8000-0000000000e1",
    "id": "00000000-0000-4000-8000-0000000005e5",
    "runs": [
      {
        "assistant_text": "Done: the hat is blue.",
        "base_variation_id": "00000000-0000-4000-8000-0000000000e0",
        "cost_micro_usd": 62500,
        "created_at": "2024-05-01T12:30:00Z",
        "error": null,
        "finished_at": "2024-05-01T12:30:00Z",
        "had_mask": true,
        "id": "00000000-0000-4000-8000-0000000000f1",
        "message": "Make the hat blue",
        "result_variation_ids": [
          "00000000-0000-4000-8000-0000000000e1"
        ],
        "service_calls": [
          {
            "cost_micro_usd": 50000,
            "operation": "edit",
            "prompt": "Change the hat to blue",
            "service": "gemini",
            "summary": "Gemini: edit from Source · 2K · 1 result · $0.05"
          }
        ],
        "service_cost_micro_usd": 50000,
        "status": "Done",
        "status_text": null
      }
    ],
    "source_image_id": "00000000-0000-4000-8000-00000000001a",
    "spend_micro_usd": 62500,
    "status": "Active",
    "updated_at": "2024-05-01T12:30:00Z",
    "variations": [
      {
        "created_by_run_id": null,
        "download_url": "https://uploads.example.org/Source.png?download=1",
        "has_alpha": false,
        "height": 768,
        "id": "00000000-0000-4000-8000-0000000000e0",
        "is_source": true,
        "label": "Source",
        "n": 0,
        "parent_variation_id": null,
        "saved_as_image_id": null,
        "url": "https://uploads.example.org/Source.png",
        "width": 1024
      },
      {
        "created_by_run_id": "00000000-0000-4000-8000-0000000000f1",
        "download_url": "https://uploads.example.org/v1.png?download=1",
        "has_alpha": true,
        "height": 768,
        "id": "00000000-0000-4000-8000-0000000000e1",
        "is_source": false,
        "label": "v1",
        "n": 1,
        "parent_variation_id": "00000000-0000-4000-8000-0000000000e0",
        "saved_as_image_id": "00000000-0000-4000-8000-00000000001b",
        "url": "https://uploads.example.org/v1.png",
        "width": 1024
      }
    ]
  }
} satisfies ImageAiMessageResponse;

/** Accepted on input only; see fixtures/image-ai-run-aliases-input.json for what the backend reads. */
export const imageAiRunAliasesInput = {
  "assistant_text": "Done: the hat is blue.",
  "base_variation_id": "00000000-0000-4000-8000-0000000000e0",
  "cost_micro_usd": 62500,
  "created_at": "2024-05-01T12:30:00Z",
  "error": null,
  "finished_at": "2024-05-01T12:30:00Z",
  "had_mask": true,
  "id": "00000000-0000-4000-8000-0000000000f1",
  "message": "Make the hat blue",
  "recraft_calls": [
    {
      "cost_micro_usd": 50000,
      "operation": "edit",
      "prompt": "Change the hat to blue",
      "service": "gemini",
      "summary": "Gemini: edit from Source · 2K · 1 result · $0.05"
    }
  ],
  "recraft_cost_micro_usd": 50000,
  "result_variation_ids": [
    "00000000-0000-4000-8000-0000000000e1"
  ],
  "status": "Failed",
  "status_text": null
} satisfies Omit<ImageAiRun, "service_calls" | "service_cost_micro_usd"> & { recraft_calls: Array<ImageAiServiceCall>, recraft_cost_micro_usd: number };

export const imageAiRunStatusResponse = {
  "status": "Running",
  "status_text": "Editing the picture…"
} satisfies ImageAiRunStatusResponse;

export const imageAiSaveRequest = {
  "copy_categories": false,
  "copy_description": true,
  "copy_premium": false,
  "copy_styles_age_ranges": true,
  "copy_tags": true,
  "name": "Blue hat",
  "variation_id": "00000000-0000-4000-8000-0000000000e1"
} satisfies ImageAiSaveRequest;

/** Accepted on input only; see fixtures/image-ai-service-call-before-gemini-input.json for what the backend reads. */
export const imageAiServiceCallBeforeGeminiInput = {
  "cost_micro_usd": 35000,
  "operation": "image_to_image",
  "summary": "Recraft: image to image"
} satisfies Omit<ImageAiServiceCall, "service">;

export const imageAiSessionListResponse = {
  "derived_images": [
    {
      "created_at": "2024-05-01T12:30:00Z",
      "id": "00000000-0000-4000-8000-00000000001b",
      "name": "Blue hat",
      "publish_at": null
    }
  ],
  "sessions": [
    {
      "created_at": "2024-05-01T12:30:00Z",
      "id": "00000000-0000-4000-8000-0000000005e5",
      "updated_at": "2024-05-01T12:30:00Z",
      "variation_count": 2
    }
  ]
} satisfies ImageAiSessionListResponse;

export const imageGenerateRequest = {
  "prompt": "כלב עם כובע",
  "shape": "square",
  "style": "coloringPage",
  "transparent": true
} satisfies ImageGenerateRequest;

export const imageGenerateResponse = {
  "id": "00000000-0000-4000-8000-00000000006e",
  "options": [
    "https://uploads.example.org/1.png",
    "https://uploads.example.org/2.png"
  ]
} satisfies ImageGenerateResponse;

export const imageGenerationSettingsResponse = {
  "dayCostMicroUsd": 140000,
  "maxPerDay": null,
  "maxTotalDollars": 50,
  "model": "Pro",
  "recentCostMicroUsd": 1680000,
  "recentCount": 12
} satisfies ImageGenerationSettingsResponse;

export const internallyTaggedMediaGroupKind = {
  "media_kind": "pdf"
} satisfies MediaGroupKind;

export const jigCodeResponse = {
  "created_at": "2024-05-01T12:30:00Z",
  "expires_at": "2024-05-01T12:30:00Z",
  "index": 1234,
  "jig_id": "00000000-0000-4000-8000-000000000001",
  "name": "Class A",
  "settings": {
    "direction": "ltr",
    "dragAssist": false,
    "scoring": true
  }
} satisfies JigCodeResponse;

export const jigCodeUpdateRequest = {
  "name": "Class B",
  "settings": null
} satisfies JigCodeUpdateRequest;

export const jigPlaySession = {
  "deal": [
    {
      "question_ids": [
        "00000000-0000-4000-8000-0000000009e1",
        "00000000-0000-4000-8000-0000000009e5"
      ],
      "stable_module_id": "00000000-0000-4000-8000-00000000005b"
    },
    {
      "question_ids": [],
      "stable_module_id": "00000000-0000-4000-8000-00000000005f"
    }
  ],
  "modules": [
    {
      "DragDrop": {
        "items": {
          "4294967303": {
            "failed_tries": 2
          }
        },
        "stable_module_id": "00000000-0000-4000-8000-00000000005a"
      }
    },
    {
      "CardQuiz": {
        "rounds": [
          {
            "card_index": 4294967303,
            "failed_tries": 1,
            "question_id": "00000000-0000-4000-8000-0000000009e1"
          }
        ],
        "stable_module_id": "00000000-0000-4000-8000-00000000005b"
      }
    },
    {
      "Matching": {
        "rounds": [
          {
            "3": {
              "failed_tries": 1,
              "question_id": "00000000-0000-4000-8000-0000000009e2"
            }
          }
        ],
        "stable_module_id": "00000000-0000-4000-8000-00000000005c"
      }
    },
    {
      "Tracing": {
        "items": [
          {
            "best_score": 92,
            "item_id": "00000000-0000-4000-8000-00000000071a",
            "tries": 3
          },
          {
            "best_score": null,
            "item_id": "00000000-0000-4000-8000-00000000071b",
            "tries": 0
          }
        ],
        "stable_module_id": "00000000-0000-4000-8000-00000000005d"
      }
    },
    {
      "WordPuzzles": {
        "best_score": 63,
        "best_words": [
          {
            "found": true,
            "hinted": true,
            "word_id": "00000000-0000-4000-8000-0000000009e3"
          },
          {
            "found": false,
            "hinted": false,
            "word_id": "00000000-0000-4000-8000-0000000009e4"
          }
        ],
        "best_words_found": 1,
        "hints_used_on_best": 1,
        "stable_module_id": "00000000-0000-4000-8000-00000000005e",
        "words_total": 2
      }
    },
    {
      "Wheel": {
        "items": [
          {
            "label": "בָּ · ba",
            "max_points": 2,
            "mistakes": 1,
            "points": 1
          }
        ],
        "stable_module_id": "00000000-0000-4000-8000-000000000060"
      }
    },
    {
      "DigSite": {
        "empty_squares": 3,
        "finds": [
          {
            "artifact_id": "00000000-0000-4000-8000-0000000000d1",
            "collected": true,
            "heard_to_end": null,
            "name": "Scarab",
            "uncovered": true
          },
          {
            "artifact_id": "00000000-0000-4000-8000-0000000000d2",
            "collected": false,
            "heard_to_end": false,
            "name": "Boat",
            "uncovered": true
          }
        ],
        "stable_module_id": "00000000-0000-4000-8000-000000000061"
      }
    },
    {
      "SayIt": {
        "counts_in_score": true,
        "items": [
          {
            "best_score": 82,
            "item_id": "00000000-0000-4000-8000-0000000005a1",
            "skipped": false,
            "text": "שָׁלוֹם",
            "tries": 2
          },
          {
            "best_score": null,
            "item_id": "00000000-0000-4000-8000-0000000005a2",
            "skipped": true,
            "text": "Good morning",
            "tries": 0
          }
        ],
        "stable_module_id": "00000000-0000-4000-8000-000000000062"
      }
    }
  ],
  "seed": 3735928559,
  "visited": [
    "00000000-0000-4000-8000-00000000005a"
  ]
} satisfies JigPlaySession;

export const jigRating = "two" satisfies JigRating;

export const jigResponse = {
  "adminData": {
    "blocked": false,
    "curated": true,
    "premium": false,
    "rating": "three",
    "requiresSignature": false
  },
  "authorId": "00000000-0000-4000-8000-00000000000e",
  "authorName": "Teacher",
  "creatorId": "00000000-0000-4000-8000-00000000000e",
  "id": "00000000-0000-4000-8000-000000000001",
  "isLiked": false,
  "jigData": {
    "additionalResources": [],
    "affiliations": [],
    "ageRanges": [
      "00000000-0000-4000-8000-000000000071"
    ],
    "audioBackground": null,
    "audioEffects": {
      "feedbackNegative": [],
      "feedbackPositive": [
        "ting"
      ]
    },
    "categories": [],
    "createdAt": "2024-05-01T12:30:00Z",
    "defaultPlayerSettings": {
      "direction": "ltr",
      "dragAssist": false,
      "scoring": true
    },
    "description": "Letters",
    "displayName": "Aleph Bet",
    "draftOrLive": "live",
    "language": "he",
    "lastEdited": null,
    "locked": false,
    "modules": [
      {
        "id": "00000000-0000-4000-8000-00000000002a",
        "is_complete": true,
        "kind": "Memory",
        "stable_id": "00000000-0000-4000-8000-00000000005a"
      }
    ],
    "otherKeywords": "",
    "privacyLevel": "public",
    "theme": "Chalkboard",
    "translatedDescription": {
      "he": "שלום"
    },
    "translatedKeywords": ""
  },
  "likes": 4294967303,
  "liveUpToDate": true,
  "maxScore": 10,
  "plays": 4294967304,
  "publishedAt": "2024-05-01T12:30:00Z",
  "shareUrl": "https://jigzi.org/jig/play/x",
  "studentShareUrl": ""
} satisfies JigResponse;

export const legacySlideAskQuestions = {
  "activity": {
    "ask_questions": {
      "items": [
        {
          "answer_filename": null,
          "hotspot": {
            "shape": {
              "Rect": [
                0.5,
                0.25
              ]
            }
          },
          "question_filename": "q.mp3",
          "wrong_filename": null
        }
      ]
    }
  },
  "design": {
    "bgs": [
      "bg.png"
    ],
    "stickers": [
      {
        "filename": "s.png",
        "hide": false,
        "kind": {
          "text": null
        },
        "transform_matrix": [
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0
        ]
      }
    ]
  },
  "image_full": "full.jpg"
} satisfies Slide;

export const legacySlideNoActivity = {
  "design": {
    "bgs": [
      "bg.png"
    ],
    "stickers": [
      {
        "filename": "s.png",
        "hide": false,
        "kind": {
          "text": null
        },
        "transform_matrix": [
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0
        ]
      }
    ]
  },
  "image_full": "full.jpg"
} satisfies Slide;

export const legacySlidePuzzle = {
  "activity": {
    "puzzle": {
      "fly_back_to_origin": true,
      "items": [
        {
          "hotspot": {
            "shape": {
              "Rect": [
                0.5,
                0.25
              ]
            }
          }
        }
      ],
      "jump_index": 4294967303,
      "show_hints": false,
      "show_preview": false,
      "theme": "extrude"
    }
  },
  "design": {
    "bgs": [
      "bg.png"
    ],
    "stickers": [
      {
        "filename": "s.png",
        "hide": false,
        "kind": {
          "text": null
        },
        "transform_matrix": [
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0
        ]
      }
    ]
  },
  "image_full": "full.jpg"
} satisfies Slide;

export const legacySlideSaySomething = {
  "activity": {
    "say_something": {
      "advance_trigger": "tap"
    }
  },
  "design": {
    "bgs": [
      "bg.png"
    ],
    "stickers": [
      {
        "filename": "s.png",
        "hide": false,
        "kind": {
          "text": null
        },
        "transform_matrix": [
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0
        ]
      }
    ]
  },
  "image_full": "full.jpg"
} satisfies Slide;

export const legacySlideSoundboard = {
  "activity": {
    "soundboard": {
      "bg_audio_filename": "bg.mp3",
      "items": [
        {
          "hotspot": {
            "shape": {
              "Rect": [
                0.5,
                0.25
              ]
            }
          },
          "text": "hi"
        }
      ],
      "one_at_a_time": true,
      "show_hints": false
    }
  },
  "design": {
    "bgs": [
      "bg.png"
    ],
    "stickers": [
      {
        "filename": "s.png",
        "hide": false,
        "kind": {
          "text": null
        },
        "transform_matrix": [
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0
        ]
      }
    ]
  },
  "image_full": "full.jpg"
} satisfies Slide;

export const legacySlideTalkType = {
  "activity": {
    "talk_type": {
      "items": [
        {
          "answer_kind": "audio",
          "hotspot": {
            "shape": {
              "Rect": [
                0.5,
                0.25
              ]
            }
          },
          "input_language": "he"
        }
      ],
      "show_hints": true
    }
  },
  "design": {
    "bgs": [
      "bg.png"
    ],
    "stickers": [
      {
        "filename": "s.png",
        "hide": false,
        "kind": {
          "text": null
        },
        "transform_matrix": [
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0
        ]
      }
    ]
  },
  "image_full": "full.jpg"
} satisfies Slide;

export const legacySlideVideo = {
  "activity": {
    "video": {
      "src": {
        "youtube": "dQw4w9WgXcQ"
      }
    }
  },
  "design": {
    "bgs": [
      "bg.png"
    ],
    "stickers": [
      {
        "filename": "s.png",
        "hide": false,
        "kind": {
          "text": null
        },
        "transform_matrix": [
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0,
          0.0
        ]
      }
    ]
  },
  "image_full": "full.jpg"
} satisfies Slide;

export const metadataNotFound = {
  "id": "00000000-0000-4000-8000-00000000003e",
  "index": 4,
  "kind": "AgeRange",
  "media_group_kind": {
    "media_kind": "image"
  }
} satisfies MetadataNotFound;

export const moduleAssistBackend = {
  "audio": {
    "id": "00000000-0000-4000-8000-0000000000a1",
    "lib": "User"
  },
  "text": "Hello"
} satisfies ModuleAssist;

/** What a wasm-built client sent; the backend form ignores the extra field. */
export const moduleAssistWasmClient = {
  "always_show": true,
  "audio": null,
  "text": "Hello"
} satisfies ModuleAssist & { always_show: boolean };

export const moduleKindMemory = "Memory" satisfies ModuleKind;

export const moduleKindTappingBoard = "TappingBoard" satisfies ModuleKind;

export const omitActivityHotspotAbsent = {
  "shape": {
    "Rect": [
      1.5,
      1.5
    ]
  }
} satisfies Hotspot;

export const omitActivityHotspotPresent = {
  "shape": {
    "Rect": [
      1.5,
      1.5
    ]
  },
  "transform_matrix": [
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5
  ]
} satisfies Hotspot;

export const omitActivityPuzzleAbsent = {
  "fly_back_to_origin": true,
  "items": [
    {
      "audio_filename": "text",
      "hotspot": {
        "shape": {
          "Rect": [
            1.5,
            1.5
          ]
        },
        "transform_matrix": [
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5
        ]
      }
    }
  ],
  "show_hints": true,
  "show_preview": true,
  "theme": "regular"
} satisfies Puzzle;

export const omitActivityPuzzleItemAbsent = {
  "hotspot": {
    "shape": {
      "Rect": [
        1.5,
        1.5
      ]
    },
    "transform_matrix": [
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5
    ]
  }
} satisfies PuzzleItem;

export const omitActivityPuzzleItemPresent = {
  "audio_filename": "text",
  "hotspot": {
    "shape": {
      "Rect": [
        1.5,
        1.5
      ]
    },
    "transform_matrix": [
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5
    ]
  }
} satisfies PuzzleItem;

export const omitActivityPuzzlePresent = {
  "audio_filename": "text",
  "fly_back_to_origin": true,
  "items": [
    {
      "audio_filename": "text",
      "hotspot": {
        "shape": {
          "Rect": [
            1.5,
            1.5
          ]
        },
        "transform_matrix": [
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5
        ]
      }
    }
  ],
  "jump_index": 2,
  "show_hints": true,
  "show_preview": true,
  "theme": "regular"
} satisfies Puzzle;

export const omitActivitySaySomethingAbsent = {
  "advance_trigger": "audio_end"
} satisfies SaySomething;

export const omitActivitySaySomethingPresent = {
  "advance_index": 2,
  "advance_trigger": "audio_end",
  "audio_filename": "text"
} satisfies SaySomething;

export const omitActivitySoundboardAbsent = {
  "items": [
    {
      "audio_filename": "text",
      "hotspot": {
        "shape": {
          "Rect": [
            1.5,
            1.5
          ]
        },
        "transform_matrix": [
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5
        ]
      },
      "jump_index": 2,
      "text": "text"
    }
  ],
  "one_at_a_time": true,
  "show_hints": true
} satisfies Soundboard;

export const omitActivitySoundboardItemAbsent = {
  "hotspot": {
    "shape": {
      "Rect": [
        1.5,
        1.5
      ]
    },
    "transform_matrix": [
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5
    ]
  }
} satisfies SoundboardItem;

export const omitActivitySoundboardItemPresent = {
  "audio_filename": "text",
  "hotspot": {
    "shape": {
      "Rect": [
        1.5,
        1.5
      ]
    },
    "transform_matrix": [
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5
    ]
  },
  "jump_index": 2,
  "text": "text"
} satisfies SoundboardItem;

export const omitActivitySoundboardPresent = {
  "audio_filename": "text",
  "bg_audio_filename": "text",
  "highlight_color": "text",
  "items": [
    {
      "audio_filename": "text",
      "hotspot": {
        "shape": {
          "Rect": [
            1.5,
            1.5
          ]
        },
        "transform_matrix": [
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5
        ]
      },
      "jump_index": 2,
      "text": "text"
    }
  ],
  "one_at_a_time": true,
  "show_hints": true
} satisfies Soundboard;

export const omitActivityTalkTypeAbsent = {
  "items": [
    {
      "answer_kind": "text",
      "audio_filename": "text",
      "hotspot": {
        "shape": {
          "Rect": [
            1.5,
            1.5
          ]
        },
        "transform_matrix": [
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5
        ]
      },
      "input_language": "text",
      "texts": [
        "text"
      ]
    }
  ],
  "show_hints": true
} satisfies TalkType;

export const omitActivityTalkTypeItemAbsent = {
  "answer_kind": "text",
  "hotspot": {
    "shape": {
      "Rect": [
        1.5,
        1.5
      ]
    },
    "transform_matrix": [
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5
    ]
  }
} satisfies TalkTypeItem;

export const omitActivityTalkTypeItemPresent = {
  "answer_kind": "text",
  "audio_filename": "text",
  "hotspot": {
    "shape": {
      "Rect": [
        1.5,
        1.5
      ]
    },
    "transform_matrix": [
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5,
      1.5
    ]
  },
  "input_language": "text",
  "texts": [
    "text"
  ]
} satisfies TalkTypeItem;

export const omitActivityTalkTypePresent = {
  "audio_filename": "text",
  "items": [
    {
      "answer_kind": "text",
      "audio_filename": "text",
      "hotspot": {
        "shape": {
          "Rect": [
            1.5,
            1.5
          ]
        },
        "transform_matrix": [
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5
        ]
      },
      "input_language": "text",
      "texts": [
        "text"
      ]
    }
  ],
  "jump_index": 2,
  "show_hints": true
} satisfies TalkType;

export const omitActivityVideoAbsent = {
  "src": {
    "youtube": "text"
  }
} satisfies Video;

export const omitActivityVideoPresent = {
  "range": [
    1.5,
    1.5
  ],
  "src": {
    "youtube": "text"
  },
  "transform_matrix": [
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5
  ]
} satisfies Video;

export const omitAdditionalResourceAdditionalResourceUpdateRequestAbsent = {} satisfies AdditionalResourceUpdateRequest;

export const omitAdditionalResourceAdditionalResourceUpdateRequestPresent = {
  "displayName": "text",
  "imageId": "00000000-0000-4000-8000-000000000001",
  "jigId": "00000000-0000-4000-8000-000000000001",
  "resourceTypeId": "00000000-0000-4000-8000-000000000001"
} satisfies AdditionalResourceUpdateRequest;

export const omitAdminSearchSchoolsParamsAbsent = {
  "page": 2,
  "page_limit": 2
} satisfies SearchSchoolsParams;

export const omitAdminSearchSchoolsParamsPresent = {
  "page": 2,
  "page_limit": 2,
  "q": "text",
  "verified": true
} satisfies SearchSchoolsParams;

export const omitAdminUpdateSearchSettingsRequestAbsent = {} satisfies UpdateSearchSettingsRequest;

export const omitAdminUpdateSearchSettingsRequestPresent = {
  "contentTranslationCharBudget": 5000000,
  "contentTranslationEnabled": true,
  "contentTranslationLanguages": [
    "en",
    "iw"
  ],
  "resetCharsUsed": true
} satisfies UpdateSearchSettingsRequest;

export const omitAgentImageSearchQueryAbsent = {
  "q": "text"
} satisfies AgentImageSearchQuery;

export const omitAgentImageSearchQueryPresent = {
  "page": 2,
  "q": "text"
} satisfies AgentImageSearchQuery;

export const omitAgentJigListQueryAbsent = {} satisfies AgentJigListQuery;

export const omitAgentJigListQueryPresent = {
  "page": 2,
  "q": "text"
} satisfies AgentJigListQuery;

export const omitAgentJigUpdateRequestAbsent = {} satisfies AgentJigUpdateRequest;

export const omitAgentJigUpdateRequestPresent = {
  "additionalResources": [
    {
      "displayName": "text",
      "link": "https://example.com/",
      "resourceTypeId": "00000000-0000-4000-8000-000000000001"
    }
  ],
  "affiliations": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "ageRanges": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "audioEffects": {
    "feedbackNegative": [
      "bang"
    ],
    "feedbackPositive": [
      "correct"
    ]
  },
  "backgroundMusic": "happyWhistle",
  "categories": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "description": "text",
  "displayName": "text",
  "language": "text",
  "playerSettings": {
    "direction": "ltr",
    "dragAssist": true,
    "scoring": true
  },
  "privacyLevel": "public",
  "theme": "Blank"
} satisfies AgentJigUpdateRequest;

export const omitAgentModuleCreateRequestAbsent = {
  "body": {
    "htmlPackage": {
      "content": null
    }
  }
} satisfies AgentModuleCreateRequest;

export const omitAgentModuleCreateRequestPresent = {
  "body": {
    "htmlPackage": {
      "content": null
    }
  },
  "index": 2
} satisfies AgentModuleCreateRequest;

export const omitAgentModuleUpdateRequestAbsent = {
  "version": "text"
} satisfies AgentModuleUpdateRequest;

export const omitAgentModuleUpdateRequestPresent = {
  "body": {
    "htmlPackage": {
      "content": null
    }
  },
  "index": 2,
  "version": "text"
} satisfies AgentModuleUpdateRequest;

export const omitAgentOwnImagesQueryAbsent = {} satisfies AgentOwnImagesQuery;

export const omitAgentOwnImagesQueryPresent = {
  "after": "00000000-0000-4000-8000-000000000001",
  "q": "text"
} satisfies AgentOwnImagesQuery;

export const omitBillingAccountAbsent = {
  "account_id": "00000000-0000-4000-8000-000000000001",
  "account_type": "Individual",
  "created_at": "2024-05-01T12:30:00Z"
} satisfies Account;

export const omitBillingAccountPresent = {
  "account_id": "00000000-0000-4000-8000-000000000001",
  "account_type": "Individual",
  "created_at": "2024-05-01T12:30:00Z",
  "payment_method": {
    "payment_method_type": "ApplePay",
    "stripe_payment_method_id": "text"
  },
  "stripe_customer_id": "text",
  "subscription": {
    "account_id": "00000000-0000-4000-8000-000000000001",
    "amount_due_in_cents": 2,
    "applied_coupon": {
      "coupon_from": "2024-05-01T12:30:00Z",
      "coupon_name": "text",
      "coupon_percent": 0.5,
      "coupon_to": "2024-05-01T12:30:00Z"
    },
    "auto_renew": true,
    "created_at": "2024-05-01T12:30:00Z",
    "current_period_end": "2024-05-01T12:30:00Z",
    "is_trial": true,
    "latest_invoice_id": "text",
    "price": 2,
    "status": "Inactive",
    "stripe_subscription_id": "text",
    "subscription_id": "00000000-0000-4000-8000-000000000001",
    "subscription_plan_type": "individual-basic-monthly",
    "updated_at": "2024-05-01T12:30:00Z"
  },
  "updated_at": "2024-05-01T12:30:00Z"
} satisfies Account;

export const omitBillingAdminSchoolAbsent = {
  "account_id": "00000000-0000-4000-8000-000000000001",
  "created_at": "2024-05-01T12:30:00Z",
  "email": "text",
  "id": "00000000-0000-4000-8000-000000000001",
  "internal_school_name": null,
  "school_name": "text",
  "verified": true
} satisfies AdminSchool;

export const omitBillingAdminSchoolPresent = {
  "account_id": "00000000-0000-4000-8000-000000000001",
  "created_at": "2024-05-01T12:30:00Z",
  "description": "text",
  "email": "text",
  "id": "00000000-0000-4000-8000-000000000001",
  "internal_school_name": {
    "id": "00000000-0000-4000-8000-000000000001",
    "name": "text"
  },
  "location": {
    "k": 1
  },
  "organization_type": "text",
  "profile_image": "00000000-0000-4000-8000-000000000001",
  "school_name": "text",
  "updated_at": "2024-05-01T12:30:00Z",
  "verified": true,
  "website": "text"
} satisfies AdminSchool;

export const omitBillingAppliedCouponAbsent = {
  "coupon_from": "2024-05-01T12:30:00Z",
  "coupon_name": "text"
} satisfies AppliedCoupon;

export const omitBillingAppliedCouponPresent = {
  "coupon_from": "2024-05-01T12:30:00Z",
  "coupon_name": "text",
  "coupon_percent": 0.5,
  "coupon_to": "2024-05-01T12:30:00Z"
} satisfies AppliedCoupon;

export const omitBillingCreateSchoolAccountRequestAbsent = {
  "email": "text",
  "name": "text"
} satisfies CreateSchoolAccountRequest;

export const omitBillingCreateSchoolAccountRequestPresent = {
  "description": "text",
  "email": "text",
  "location": {
    "k": 1
  },
  "name": "text",
  "organization_type": "text",
  "profile_image": "00000000-0000-4000-8000-000000000001",
  "website": "text"
} satisfies CreateSchoolAccountRequest;

export const omitBillingSchoolAbsent = {
  "account_id": "00000000-0000-4000-8000-000000000001",
  "created_at": "2024-05-01T12:30:00Z",
  "email": "text",
  "id": "00000000-0000-4000-8000-000000000001",
  "school_name": "text"
} satisfies School;

export const omitBillingSchoolPresent = {
  "account_id": "00000000-0000-4000-8000-000000000001",
  "created_at": "2024-05-01T12:30:00Z",
  "description": "text",
  "email": "text",
  "id": "00000000-0000-4000-8000-000000000001",
  "location": {
    "k": 1
  },
  "organization_type": "text",
  "profile_image": "00000000-0000-4000-8000-000000000001",
  "school_name": "text",
  "updated_at": "2024-05-01T12:30:00Z",
  "website": "text"
} satisfies School;

export const omitBillingSubscriptionAbsent = {
  "account_id": "00000000-0000-4000-8000-000000000001",
  "amount_due_in_cents": null,
  "applied_coupon": null,
  "auto_renew": true,
  "created_at": "2024-05-01T12:30:00Z",
  "current_period_end": "2024-05-01T12:30:00Z",
  "is_trial": true,
  "latest_invoice_id": null,
  "price": 2,
  "status": "Inactive",
  "stripe_subscription_id": "text",
  "subscription_id": "00000000-0000-4000-8000-000000000001",
  "subscription_plan_type": "individual-basic-monthly"
} satisfies Subscription;

export const omitBillingSubscriptionPresent = {
  "account_id": "00000000-0000-4000-8000-000000000001",
  "amount_due_in_cents": 2,
  "applied_coupon": {
    "coupon_from": "2024-05-01T12:30:00Z",
    "coupon_name": "text",
    "coupon_percent": 0.5,
    "coupon_to": "2024-05-01T12:30:00Z"
  },
  "auto_renew": true,
  "created_at": "2024-05-01T12:30:00Z",
  "current_period_end": "2024-05-01T12:30:00Z",
  "is_trial": true,
  "latest_invoice_id": "text",
  "price": 2,
  "status": "Inactive",
  "stripe_subscription_id": "text",
  "subscription_id": "00000000-0000-4000-8000-000000000001",
  "subscription_plan_type": "individual-basic-monthly",
  "updated_at": "2024-05-01T12:30:00Z"
} satisfies Subscription;

export const omitBillingUpdateSchoolAccountRequestAbsent = {} satisfies UpdateSchoolAccountRequest;

export const omitBillingUpdateSchoolAccountRequestPresent = {
  "description": "text",
  "email": "text",
  "location": {
    "k": 1
  },
  "organization_type": "text",
  "profile_image": "00000000-0000-4000-8000-000000000001",
  "school_name": "text",
  "website": "text"
} satisfies UpdateSchoolAccountRequest;

export const omitBillingUpdateSubscriptionRecordAbsent = {
  "stripe_subscription_id": "text",
  "subscription_plan_id": "00000000-0000-4000-8000-000000000001"
} satisfies UpdateSubscriptionRecord;

export const omitBillingUpdateSubscriptionRecordPresent = {
  "coupon_from": "2024-05-01T12:30:00Z",
  "coupon_name": "text",
  "coupon_percent": 0.5,
  "coupon_to": "2024-05-01T12:30:00Z",
  "current_period_end": "2024-05-01T12:30:00Z",
  "is_trial": true,
  "latest_invoice_id": "text",
  "price": 2,
  "status": "Inactive",
  "stripe_subscription_id": "text",
  "subscription_plan_id": "00000000-0000-4000-8000-000000000001"
} satisfies UpdateSubscriptionRecord;

export const omitBillingUpgradeSubscriptionPlanRequestAbsent = {
  "plan_type": "individual-basic-monthly"
} satisfies UpgradeSubscriptionPlanRequest;

export const omitBillingUpgradeSubscriptionPlanRequestPresent = {
  "plan_type": "individual-basic-monthly",
  "promotion_code": "text"
} satisfies UpgradeSubscriptionPlanRequest;

export const omitCardsBaseContentAbsent = {
  "background": null,
  "editor_state": {
    "step": "Two",
    "steps_completed": [
      "One"
    ]
  },
  "feedback": {
    "audio": null,
    "text": "Match the pairs"
  },
  "instructions": {
    "audio": null,
    "text": "Match the pairs"
  },
  "mode": "WordsAndImages",
  "pairs": [
    [
      {
        "audio": null,
        "card_content": {
          "Text": "How many nights is Chanukah?"
        }
      },
      {
        "audio": null,
        "card_content": {
          "Text": "Eight"
        }
      }
    ]
  ],
  "theme": "Chalkboard"
} satisfies CardsBaseContent;

export const omitCardsBaseContentPresent = {
  "background": null,
  "editor_state": {
    "step": "Two",
    "steps_completed": [
      "One"
    ]
  },
  "feedback": {
    "audio": null,
    "text": "Match the pairs"
  },
  "instructions": {
    "audio": null,
    "text": "Match the pairs"
  },
  "mode": "WordsAndImages",
  "pairs": [
    [
      {
        "audio": null,
        "card_content": {
          "Text": "How many nights is Chanukah?"
        }
      },
      {
        "audio": null,
        "card_content": {
          "Text": "Eight"
        }
      }
    ]
  ],
  "question_ids": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "theme": "Chalkboard"
} satisfies CardsBaseContent;

export const omitCategoryCategoryAbsent = {
  "created_at": "2024-05-01T12:30:00Z",
  "id": "00000000-0000-4000-8000-000000000001",
  "name": "text",
  "updated_at": null,
  "user_scopes": [
    "Admin"
  ]
} satisfies Category;

export const omitCategoryCategoryPresent = {
  "children": [
    {
      "children": [
        {
          "created_at": "2024-05-01T12:30:00Z",
          "id": "00000000-0000-4000-8000-000000000001",
          "name": "text",
          "updated_at": "2024-05-01T12:30:00Z",
          "user_scopes": []
        }
      ],
      "created_at": "2024-05-01T12:30:00Z",
      "id": "00000000-0000-4000-8000-000000000001",
      "name": "text",
      "updated_at": "2024-05-01T12:30:00Z",
      "user_scopes": [
        "Admin"
      ]
    }
  ],
  "created_at": "2024-05-01T12:30:00Z",
  "id": "00000000-0000-4000-8000-000000000001",
  "name": "text",
  "updated_at": "2024-05-01T12:30:00Z",
  "user_scopes": [
    "Admin"
  ]
} satisfies Category;

export const omitCategoryUpdateCategoryRequestAbsent = {
  "index": null,
  "name": null
} satisfies UpdateCategoryRequest;

export const omitCategoryUpdateCategoryRequestPresent = {
  "index": 2,
  "name": "text",
  "parent_id": "00000000-0000-4000-8000-000000000001",
  "user_scopes": [
    "Admin"
  ]
} satisfies UpdateCategoryRequest;

export const omitCircleBrowseMembersQueryAbsent = {} satisfies BrowseMembersQuery;

export const omitCircleBrowseMembersQueryPresent = {
  "admin": true
} satisfies BrowseMembersQuery;

export const omitCircleCircleBrowseQueryAbsent = {} satisfies CircleBrowseQuery;

export const omitCircleCircleBrowseQueryPresent = {
  "creatorId": "me",
  "orderBy": "memberCount",
  "page": 2,
  "pageLimit": 2,
  "users": "00000000-0000-4000-8000-000000000001"
} satisfies CircleBrowseQuery;

export const omitCircleCircleSearchQueryAbsent = {} satisfies CircleSearchQuery;

export const omitCircleCircleSearchQueryPresent = {
  "creatorId": "me",
  "creatorName": "text",
  "page": 2,
  "pageLimit": 2,
  "q": "text"
} satisfies CircleSearchQuery;

export const omitCircleCircleUpdateRequestAbsent = {} satisfies CircleUpdateRequest;

export const omitCircleCircleUpdateRequestPresent = {
  "description": "text",
  "displayName": "text",
  "image": "00000000-0000-4000-8000-000000000001"
} satisfies CircleUpdateRequest;

export const omitClassGivenJigUpdateRequestAbsent = {
  "instructions": "text"
} satisfies GivenJigUpdateRequest;

export const omitClassGivenJigUpdateRequestPresent = {
  "instructions": "text",
  "instructionsAudio": "00000000-0000-4000-8000-000000000001"
} satisfies GivenJigUpdateRequest;

export const omitCodesJigCodeListRequestAbsent = {} satisfies JigCodeListRequest;

export const omitCodesJigCodeListRequestPresent = {
  "jigId": "00000000-0000-4000-8000-000000000001"
} satisfies JigCodeListRequest;

export const omitConnectedAppRequestAbsent = {
  "clientId": "text",
  "codeChallenge": "text",
  "codeChallengeMethod": "text",
  "redirectUri": "text",
  "resource": "text",
  "responseType": "text"
} satisfies ConnectedAppRequest;

export const omitConnectedAppRequestPresent = {
  "clientId": "text",
  "codeChallenge": "text",
  "codeChallengeMethod": "text",
  "redirectUri": "text",
  "resource": "text",
  "responseType": "text",
  "state": "text"
} satisfies ConnectedAppRequest;

export const omitCourseCourseBrowseQueryAbsent = {} satisfies CourseBrowseQuery;

export const omitCourseCourseBrowseQueryPresent = {
  "authorId": "me",
  "blocked": true,
  "draftOrLive": "draft",
  "isPublished": true,
  "orderBy": "playCount",
  "page": 2,
  "pageLimit": 2,
  "privacyLevel": "public",
  "resourceTypes": "00000000-0000-4000-8000-000000000001"
} satisfies CourseBrowseQuery;

export const omitCourseCourseCreateRequestAbsent = {
  "description": "text",
  "displayName": "text",
  "language": "text"
} satisfies CourseCreateRequest;

export const omitCourseCourseCreateRequestPresent = {
  "categories": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "description": "text",
  "displayName": "text",
  "language": "text"
} satisfies CourseCreateRequest;

export const omitCourseCourseSearchQueryAbsent = {} satisfies CourseSearchQuery;

export const omitCourseCourseSearchQueryPresent = {
  "authorId": "me",
  "authorName": "text",
  "blocked": true,
  "categories": "00000000-0000-4000-8000-000000000001",
  "isPublished": true,
  "language": "text",
  "otherKeywords": "text",
  "page": 2,
  "pageLimit": 2,
  "privacyLevel": "public",
  "q": "text",
  "resourceTypes": "00000000-0000-4000-8000-000000000001",
  "translatedKeywords": "text"
} satisfies CourseSearchQuery;

export const omitCourseCourseUpdateAdminDataRequestAbsent = {} satisfies CourseUpdateAdminDataRequest;

export const omitCourseCourseUpdateAdminDataRequestPresent = {
  "blocked": true,
  "curated": true,
  "premium": true,
  "rating": "one",
  "requiresSignature": true
} satisfies CourseUpdateAdminDataRequest;

export const omitCourseCourseUpdateDraftDataRequestAbsent = {} satisfies CourseUpdateDraftDataRequest;

export const omitCourseCourseUpdateDraftDataRequestPresent = {
  "authorId": "00000000-0000-4000-8000-000000000001",
  "categories": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "description": "text",
  "displayName": "text",
  "duration": 2,
  "language": "text",
  "otherKeywords": "text",
  "privacyLevel": "public",
  "units": [
    "00000000-0000-4000-8000-000000000001"
  ]
} satisfies CourseUpdateDraftDataRequest;

export const omitCoverPlaySettingsAbsent = {
  "next": "Auto"
} satisfies CoverPlaySettings;

export const omitCoverPlaySettingsPresent = {
  "after_link": "Return",
  "next": "Auto"
} satisfies CoverPlaySettings;

export const omitCurationJigCurationUpdateRequestAbsent = {} satisfies JigCurationUpdateRequest;

export const omitCurationJigCurationUpdateRequestPresent = {
  "additionalResources": true,
  "affiliations": true,
  "ageRanges": true,
  "categories": true,
  "curationStatus": "new",
  "description": true,
  "displayName": true,
  "goals": true,
  "language": true
} satisfies JigCurationUpdateRequest;

export const omitCurationResourceCurationUpdateRequestAbsent = {} satisfies ResourceCurationUpdateRequest;

export const omitCurationResourceCurationUpdateRequestPresent = {
  "additionalResources": true,
  "affiliations": true,
  "ageRanges": true,
  "categories": true,
  "curationStatus": "new",
  "description": true,
  "displayName": true,
  "language": true
} satisfies ResourceCurationUpdateRequest;

export const omitDesignSpriteAbsent = {
  "effects": [],
  "flip_horizontal": false,
  "flip_vertical": false,
  "hidden": null,
  "hover_animation": null,
  "image": {
    "id": "00000000-0000-4000-8000-000000000001",
    "kind": "png",
    "lib": "User"
  },
  "transform": {
    "origin": [
      0.0,
      0.0,
      0.0
    ],
    "rotation": [
      0.0,
      0.0,
      0.0,
      1.0
    ],
    "scale": [
      1.0,
      1.0,
      1.0
    ],
    "translation": [
      0.0,
      0.0,
      0.0
    ]
  }
} satisfies Sprite;

export const omitDesignSpritePresent = {
  "audio": {
    "id": "00000000-0000-4000-8000-000000000001",
    "lib": "User"
  },
  "effects": [],
  "flip_horizontal": false,
  "flip_vertical": false,
  "hidden": null,
  "hover_animation": null,
  "image": {
    "id": "00000000-0000-4000-8000-000000000001",
    "kind": "png",
    "lib": "User"
  },
  "link": {
    "Module": "00000000-0000-4000-8000-000000000002"
  },
  "transform": {
    "origin": [
      0.0,
      0.0,
      0.0
    ],
    "rotation": [
      0.0,
      0.0,
      0.0,
      1.0
    ],
    "scale": [
      1.0,
      1.0,
      1.0
    ],
    "translation": [
      0.0,
      0.0,
      0.0
    ]
  }
} satisfies Sprite;

export const omitDesignStickerAbsent = {
  "filename": "text",
  "hide": true,
  "kind": "background",
  "transform_matrix": [
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5
  ]
} satisfies LegacyDesignSticker;

export const omitDesignStickerPresent = {
  "animation": {
    "once": true,
    "tap": true
  },
  "audio_filename": "text",
  "filename": "text",
  "hide": true,
  "hide_toggle": "once",
  "kind": "background",
  "override_size": [
    1.5,
    1.5
  ],
  "transform_matrix": [
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5,
    1.5
  ]
} satisfies LegacyDesignSticker;

export const omitDesignTextAbsent = {
  "hidden": null,
  "hover_animation": null,
  "transform": {
    "origin": [
      0.0,
      0.0,
      0.0
    ],
    "rotation": [
      0.0,
      0.0,
      0.0,
      1.0
    ],
    "scale": [
      1.0,
      1.0,
      1.0
    ],
    "translation": [
      0.0,
      0.0,
      0.0
    ]
  },
  "value": "x"
} satisfies Text;

export const omitDesignTextPresent = {
  "audio": {
    "id": "00000000-0000-4000-8000-000000000001",
    "lib": "User"
  },
  "hidden": null,
  "hover_animation": null,
  "link": "Finish",
  "transform": {
    "origin": [
      0.0,
      0.0,
      0.0
    ],
    "rotation": [
      0.0,
      0.0,
      0.0,
      1.0
    ],
    "scale": [
      1.0,
      1.0,
      1.0
    ],
    "translation": [
      0.0,
      0.0,
      0.0
    ]
  },
  "value": "x"
} satisfies Text;

export const omitDragDropContentAbsent = {
  "backgrounds": {
    "layer_1": {
      "Color": {
        "a": 4,
        "b": 3,
        "g": 2,
        "r": 1
      }
    },
    "layer_2": {
      "Color": {
        "a": 4,
        "b": 3,
        "g": 2,
        "r": 1
      }
    }
  },
  "editor_state": {
    "step": "One",
    "steps_completed": [
      "One"
    ]
  },
  "feedback": {
    "audio": {
      "id": "00000000-0000-4000-8000-000000000001",
      "lib": "Global"
    },
    "text": "text"
  },
  "instructions": {
    "audio": {
      "id": "00000000-0000-4000-8000-000000000001",
      "lib": "Global"
    },
    "text": "text"
  },
  "items": [
    {
      "kind": "Static",
      "sticker": {
        "Sprite": {
          "effects": [],
          "flip_horizontal": true,
          "flip_vertical": true,
          "hidden": {
            "OnClick": "Appear"
          },
          "hover_animation": "Grow",
          "image": {
            "id": "00000000-0000-4000-8000-000000000001",
            "kind": "png",
            "lib": "Global"
          },
          "transform": {
            "origin": [
              1.5,
              1.5,
              1.5
            ],
            "rotation": [
              1.5,
              1.5,
              1.5,
              1.5
            ],
            "scale": [
              1.5,
              1.5,
              1.5
            ],
            "translation": [
              1.5,
              1.5,
              1.5
            ]
          }
        }
      }
    }
  ],
  "mode": "SettingTable",
  "play_settings": {
    "hint": "None",
    "time_limit": 2
  },
  "target_areas": [
    {
      "trace": {
        "audio": {
          "id": "00000000-0000-4000-8000-000000000001",
          "lib": "Global"
        },
        "kind": "Wrong",
        "shape": {
          "Rect": [
            1.5,
            1.5
          ]
        },
        "text": "text",
        "transform": {
          "origin": [
            1.5,
            1.5,
            1.5
          ],
          "rotation": [
            1.5,
            1.5,
            1.5,
            1.5
          ],
          "scale": [
            1.5,
            1.5,
            1.5
          ],
          "translation": [
            1.5,
            1.5,
            1.5
          ]
        }
      }
    }
  ],
  "theme": "Blank"
} satisfies DragDropContent;

export const omitDragDropContentPresent = {
  "backgrounds": {
    "layer_1": {
      "Color": {
        "a": 4,
        "b": 3,
        "g": 2,
        "r": 1
      }
    },
    "layer_2": {
      "Color": {
        "a": 4,
        "b": 3,
        "g": 2,
        "r": 1
      }
    }
  },
  "editor_state": {
    "step": "One",
    "steps_completed": [
      "One"
    ]
  },
  "feedback": {
    "audio": {
      "id": "00000000-0000-4000-8000-000000000001",
      "lib": "Global"
    },
    "text": "text"
  },
  "instructions": {
    "audio": {
      "id": "00000000-0000-4000-8000-000000000001",
      "lib": "Global"
    },
    "text": "text"
  },
  "item_targets": [
    {
      "sticker_idx": 2,
      "trace_idx": 2,
      "transform": {
        "origin": [
          1.5,
          1.5,
          1.5
        ],
        "rotation": [
          1.5,
          1.5,
          1.5,
          1.5
        ],
        "scale": [
          1.5,
          1.5,
          1.5
        ],
        "translation": [
          1.5,
          1.5,
          1.5
        ]
      }
    }
  ],
  "items": [
    {
      "kind": "Static",
      "sticker": {
        "Sprite": {
          "effects": [],
          "flip_horizontal": true,
          "flip_vertical": true,
          "hidden": {
            "OnClick": "Appear"
          },
          "hover_animation": "Grow",
          "image": {
            "id": "00000000-0000-4000-8000-000000000001",
            "kind": "png",
            "lib": "Global"
          },
          "transform": {
            "origin": [
              1.5,
              1.5,
              1.5
            ],
            "rotation": [
              1.5,
              1.5,
              1.5,
              1.5
            ],
            "scale": [
              1.5,
              1.5,
              1.5
            ],
            "translation": [
              1.5,
              1.5,
              1.5
            ]
          }
        }
      }
    }
  ],
  "mode": "SettingTable",
  "play_settings": {
    "hint": "None",
    "time_limit": 2
  },
  "target_areas": [
    {
      "trace": {
        "audio": {
          "id": "00000000-0000-4000-8000-000000000001",
          "lib": "Global"
        },
        "kind": "Wrong",
        "shape": {
          "Rect": [
            1.5,
            1.5
          ]
        },
        "text": "text",
        "transform": {
          "origin": [
            1.5,
            1.5,
            1.5
          ],
          "rotation": [
            1.5,
            1.5,
            1.5,
            1.5
          ],
          "scale": [
            1.5,
            1.5,
            1.5
          ],
          "translation": [
            1.5,
            1.5,
            1.5
          ]
        }
      }
    }
  ],
  "theme": "Blank"
} satisfies DragDropContent;

export const omitHtmlPackageAdminHtmlPackageListQueryAbsent = {} satisfies AdminHtmlPackageListQuery;

export const omitHtmlPackageAdminHtmlPackageListQueryPresent = {
  "page": 1,
  "status": "rejected"
} satisfies AdminHtmlPackageListQuery;

export const omitHtmlPackageCreateRequestAbsent = {
  "files": [
    {
      "path": "index.html",
      "size": 5
    }
  ],
  "name": "Maze"
} satisfies HtmlPackageCreateRequest;

export const omitHtmlPackageCreateRequestPresent = {
  "files": [],
  "name": "Maze",
  "zipSize": 5
} satisfies HtmlPackageCreateRequest;

export const omitImageAiEditImageAiMessageRequestAbsent = {
  "text": "Make the hat blue"
} satisfies ImageAiMessageRequest;

export const omitImageAiEditImageAiMessageRequestPresent = {
  "base_variation_id": "00000000-0000-4000-8000-000000000002",
  "mask_png_base64": "iVBORw0KGgo=",
  "text": "Make the hat blue"
} satisfies ImageAiMessageRequest;

export const omitImageAiEditImageAiServiceCallAbsent = {
  "cost_micro_usd": 10000,
  "operation": "remove_background",
  "service": "recraft",
  "summary": "Recraft: remove background"
} satisfies ImageAiServiceCall;

export const omitImageAiEditImageAiServiceCallPresent = {
  "cost_micro_usd": 10000,
  "operation": "remove_background",
  "prompt": "A blue hat",
  "service": "recraft",
  "summary": "Recraft: remove background"
} satisfies ImageAiServiceCall;

export const omitImageImageBrowseQueryAbsent = {} satisfies ImageBrowseQuery;

export const omitImageImageBrowseQueryPresent = {
  "isPublished": true,
  "page": 2,
  "pageLimit": 2,
  "size": "Canvas"
} satisfies ImageBrowseQuery;

export const omitImageImageSearchQueryAbsent = {
  "q": "text"
} satisfies ImageSearchQuery;

export const omitImageImageSearchQueryPresent = {
  "affiliations": "00000000-0000-4000-8000-000000000001",
  "ageRanges": "00000000-0000-4000-8000-000000000001",
  "categories": "00000000-0000-4000-8000-000000000001",
  "isPremium": true,
  "isPublished": true,
  "page": 2,
  "pageLimit": 2,
  "q": "text",
  "size": "Canvas",
  "styles": "00000000-0000-4000-8000-000000000001",
  "tags": "3",
  "tagsPriority": "3"
} satisfies ImageSearchQuery;

export const omitImageImageUpdateRequestAbsent = {
  "affiliations": null,
  "age_ranges": null,
  "categories": null,
  "description": null,
  "is_premium": null,
  "name": null,
  "styles": null,
  "tags": null
} satisfies ImageUpdateRequest;

export const omitImageImageUpdateRequestPresent = {
  "affiliations": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "age_ranges": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "categories": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "description": "text",
  "is_premium": true,
  "name": "text",
  "publish_at": {
    "At": "2024-05-01T12:30:00Z"
  },
  "styles": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "tags": [
    2
  ]
} satisfies ImageUpdateRequest;

export const omitImageRecentUserRecentImageListRequestAbsent = {
  "limit": 2
} satisfies UserRecentImageListRequest;

export const omitImageRecentUserRecentImageListRequestPresent = {
  "limit": 2,
  "used_as": "Background"
} satisfies UserRecentImageListRequest;

export const omitImageRecentUserRecentImageUpsertRequestAbsent = {
  "id": "00000000-0000-4000-8000-000000000001",
  "kind": "png",
  "library": "User"
} satisfies UserRecentImageUpsertRequest;

export const omitImageRecentUserRecentImageUpsertRequestPresent = {
  "id": "00000000-0000-4000-8000-000000000001",
  "kind": "png",
  "library": "User",
  "used_as": "Picture"
} satisfies UserRecentImageUpsertRequest;

export const omitImageUserCreateRequestAbsent = {
  "size": "Sticker"
} satisfies UserImageCreateRequest;

export const omitImageUserCreateRequestPresent = {
  "background": true,
  "name": "text",
  "size": "Sticker"
} satisfies UserImageCreateRequest;

export const omitJigCodesJigPlaySessionAbsent = {
  "modules": [],
  "visited": [
    "00000000-0000-4000-8000-000000000002"
  ]
} satisfies JigPlaySession;

export const omitJigCodesJigPlaySessionCardQuizRoundAbsent = {
  "card_index": 2,
  "failed_tries": 1
} satisfies JigPlaySessionCardQuizRound;

export const omitJigCodesJigPlaySessionCardQuizRoundPresent = {
  "card_index": 2,
  "failed_tries": 1,
  "question_id": "00000000-0000-4000-8000-000000000001"
} satisfies JigPlaySessionCardQuizRound;

export const omitJigCodesJigPlaySessionMatchingCardAbsent = {
  "failed_tries": 1
} satisfies JigPlaySessionMatchingCard;

export const omitJigCodesJigPlaySessionMatchingCardPresent = {
  "failed_tries": 1,
  "question_id": "00000000-0000-4000-8000-000000000001"
} satisfies JigPlaySessionMatchingCard;

export const omitJigCodesJigPlaySessionPresent = {
  "deal": [
    {
      "question_ids": [
        "00000000-0000-4000-8000-000000000001"
      ],
      "stable_module_id": "00000000-0000-4000-8000-000000000002"
    }
  ],
  "modules": [],
  "seed": 3735928559,
  "visited": [
    "00000000-0000-4000-8000-000000000002"
  ]
} satisfies JigPlaySession;

export const omitJigJigBrowseQueryAbsent = {} satisfies JigBrowseQuery;

export const omitJigJigBrowseQueryPresent = {
  "authorId": "me",
  "blocked": true,
  "builtWithAiCreator": true,
  "draftOrLive": "draft",
  "isPublished": true,
  "orderBy": "createdAt",
  "page": 2,
  "pageLimit": 2,
  "privacyLevel": "public",
  "resourceTypes": "00000000-0000-4000-8000-000000000001"
} satisfies JigBrowseQuery;

export const omitJigJigCreateRequestAbsent = {
  "defaultPlayerSettings": {
    "direction": "ltr",
    "dragAssist": true,
    "scoring": true
  },
  "description": "text",
  "displayName": "text",
  "language": "text"
} satisfies JigCreateRequest;

export const omitJigJigCreateRequestPresent = {
  "affiliations": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "ageRanges": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "categories": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "defaultPlayerSettings": {
    "direction": "ltr",
    "dragAssist": true,
    "scoring": true
  },
  "description": "text",
  "displayName": "text",
  "language": "text"
} satisfies JigCreateRequest;

export const omitJigJigDataAbsent = {
  "additionalResources": [],
  "affiliations": [],
  "ageRanges": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "audioBackground": null,
  "audioEffects": {
    "feedbackNegative": [],
    "feedbackPositive": []
  },
  "categories": [],
  "createdAt": "2024-05-01T12:30:00Z",
  "defaultPlayerSettings": {
    "direction": "ltr",
    "dragAssist": false,
    "scoring": true
  },
  "description": "",
  "displayName": "Chanukah review",
  "draftOrLive": "live",
  "language": "en",
  "lastEdited": null,
  "locked": false,
  "modules": [
    {
      "id": "00000000-0000-4000-8000-000000000001",
      "is_complete": true,
      "kind": "WordPuzzles",
      "stable_id": "00000000-0000-4000-8000-000000000002"
    }
  ],
  "otherKeywords": "",
  "privacyLevel": "unlisted",
  "theme": "Chalkboard",
  "translatedDescription": {},
  "translatedKeywords": ""
} satisfies JigData;

export const omitJigJigDataPresent = {
  "additionalResources": [],
  "affiliations": [],
  "ageRanges": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "assessReview": {
    "reshuffle_every_play": false,
    "topic": "Chanukah"
  },
  "audioBackground": null,
  "audioEffects": {
    "feedbackNegative": [],
    "feedbackPositive": []
  },
  "categories": [],
  "createdAt": "2024-05-01T12:30:00Z",
  "defaultPlayerSettings": {
    "direction": "ltr",
    "dragAssist": false,
    "scoring": true
  },
  "description": "",
  "displayName": "Chanukah review",
  "draftOrLive": "live",
  "language": "en",
  "lastEdited": null,
  "locked": false,
  "modules": [
    {
      "id": "00000000-0000-4000-8000-000000000001",
      "is_complete": true,
      "kind": "WordPuzzles",
      "stable_id": "00000000-0000-4000-8000-000000000002"
    }
  ],
  "otherKeywords": "",
  "privacyLevel": "unlisted",
  "theme": "Chalkboard",
  "translatedDescription": {},
  "translatedKeywords": ""
} satisfies JigData;

export const omitJigJigResponseAbsent = {
  "adminData": {
    "blocked": false,
    "curated": false,
    "premium": false,
    "rating": null,
    "requiresSignature": false
  },
  "authorId": "00000000-0000-4000-8000-000000000001",
  "authorName": "Teacher",
  "creatorId": "00000000-0000-4000-8000-000000000001",
  "id": "00000000-0000-4000-8000-000000000001",
  "isLiked": false,
  "jigData": {
    "additionalResources": [],
    "affiliations": [],
    "ageRanges": [
      "00000000-0000-4000-8000-000000000001"
    ],
    "audioBackground": null,
    "audioEffects": {
      "feedbackNegative": [],
      "feedbackPositive": []
    },
    "categories": [],
    "createdAt": "2024-05-01T12:30:00Z",
    "defaultPlayerSettings": {
      "direction": "ltr",
      "dragAssist": false,
      "scoring": true
    },
    "description": "",
    "displayName": "Chanukah review",
    "draftOrLive": "live",
    "language": "en",
    "lastEdited": null,
    "locked": false,
    "modules": [
      {
        "id": "00000000-0000-4000-8000-000000000001",
        "is_complete": true,
        "kind": "WordPuzzles",
        "stable_id": "00000000-0000-4000-8000-000000000002"
      }
    ],
    "otherKeywords": "",
    "privacyLevel": "unlisted",
    "theme": "Chalkboard",
    "translatedDescription": {},
    "translatedKeywords": ""
  },
  "likes": 1,
  "liveUpToDate": true,
  "maxScore": 10,
  "plays": 2,
  "publishedAt": "2024-05-01T12:30:00Z",
  "shareUrl": "",
  "studentShareUrl": ""
} satisfies JigResponse;

export const omitJigJigResponsePresent = {
  "adminData": {
    "blocked": false,
    "curated": false,
    "premium": false,
    "rating": null,
    "requiresSignature": false
  },
  "authorId": "00000000-0000-4000-8000-000000000001",
  "authorName": "Teacher",
  "creatorId": "00000000-0000-4000-8000-000000000001",
  "id": "00000000-0000-4000-8000-000000000001",
  "isLiked": false,
  "jigData": {
    "additionalResources": [],
    "affiliations": [],
    "ageRanges": [
      "00000000-0000-4000-8000-000000000001"
    ],
    "audioBackground": null,
    "audioEffects": {
      "feedbackNegative": [],
      "feedbackPositive": []
    },
    "categories": [],
    "createdAt": "2024-05-01T12:30:00Z",
    "defaultPlayerSettings": {
      "direction": "ltr",
      "dragAssist": false,
      "scoring": true
    },
    "description": "",
    "displayName": "Chanukah review",
    "draftOrLive": "live",
    "language": "en",
    "lastEdited": null,
    "locked": false,
    "modules": [
      {
        "id": "00000000-0000-4000-8000-000000000001",
        "is_complete": true,
        "kind": "WordPuzzles",
        "stable_id": "00000000-0000-4000-8000-000000000002"
      }
    ],
    "otherKeywords": "",
    "privacyLevel": "unlisted",
    "theme": "Chalkboard",
    "translatedDescription": {},
    "translatedKeywords": ""
  },
  "likes": 1,
  "liveUpToDate": true,
  "matchedActivity": {
    "kind": "WordPuzzles",
    "moduleId": "00000000-0000-4000-8000-000000000001",
    "moreCount": 2,
    "position": 3
  },
  "maxScore": 10,
  "plays": 2,
  "publishedAt": "2024-05-01T12:30:00Z",
  "shareUrl": "",
  "snippet": "How many nights is <mark>Chanukah</mark>?",
  "studentShareUrl": ""
} satisfies JigResponse;

export const omitJigJigSearchQueryAbsent = {} satisfies JigSearchQuery;

export const omitJigJigSearchQueryPresent = {
  "affiliations": "00000000-0000-4000-8000-000000000001",
  "ageRanges": "00000000-0000-4000-8000-000000000001",
  "authorId": "me",
  "authorName": "text",
  "blocked": true,
  "categories": "00000000-0000-4000-8000-000000000001",
  "isPublished": true,
  "isRated": true,
  "language": "text",
  "otherKeywords": "text",
  "page": 2,
  "pageLimit": 2,
  "privacyLevel": "public",
  "q": "text",
  "resourceTypes": "00000000-0000-4000-8000-000000000001",
  "translatedKeywords": "text"
} satisfies JigSearchQuery;

export const omitJigJigUpdateAdminDataRequestAbsent = {} satisfies JigUpdateAdminDataRequest;

export const omitJigJigUpdateAdminDataRequestPresent = {
  "blocked": true,
  "curated": true,
  "premium": true,
  "rating": "one",
  "requiresSignature": true
} satisfies JigUpdateAdminDataRequest;

export const omitJigJigUpdateDraftDataRequestAbsent = {} satisfies JigUpdateDraftDataRequest;

export const omitJigJigUpdateDraftDataRequestPresent = {
  "affiliations": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "ageRanges": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "audioBackground": "funForKids",
  "audioEffects": {
    "feedbackNegative": [
      "bang"
    ],
    "feedbackPositive": [
      "correct"
    ]
  },
  "authorId": "00000000-0000-4000-8000-000000000001",
  "categories": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "defaultPlayerSettings": {
    "direction": "ltr",
    "dragAssist": true,
    "scoring": true
  },
  "description": "text",
  "displayName": "text",
  "language": "text",
  "otherKeywords": "text",
  "privacyLevel": "public",
  "theme": "Blank"
} satisfies JigUpdateDraftDataRequest;

export const omitJigListLikedRequestAbsent = {} satisfies JigListLikedRequest;

export const omitJigListLikedRequestPresent = {
  "page": 2,
  "pageLimit": 2
} satisfies JigListLikedRequest;

export const omitJigListPlayedRequestAbsent = {} satisfies ListPlayedRequest;

export const omitJigListPlayedRequestPresent = {
  "page": 2,
  "pageLimit": 2
} satisfies ListPlayedRequest;

export const omitLocaleListEntryQueryAbsent = {} satisfies ListEntryQuery;

export const omitLocaleListEntryQueryPresent = {
  "bundles": "00000000-0000-4000-8000-000000000001",
  "groupBy": "bundle"
} satisfies ListEntryQuery;

export const omitLocaleUpdateEntryRequestAbsent = {} satisfies UpdateEntryRequest;

export const omitLocaleUpdateEntryRequestPresent = {
  "bundleId": "00000000-0000-4000-8000-000000000001",
  "comments": "text",
  "english": "text",
  "hebrew": "text",
  "inApp": true,
  "inElement": true,
  "inMock": true,
  "itemKindId": "00000000-0000-4000-8000-000000000001",
  "section": "text",
  "status": "approved",
  "zeplinReference": "text"
} satisfies UpdateEntryRequest;

export const omitPlaylistListLikedRequestAbsent = {} satisfies PlaylistListLikedRequest;

export const omitPlaylistListLikedRequestPresent = {
  "page": 2,
  "pageLimit": 2
} satisfies PlaylistListLikedRequest;

export const omitPlaylistPlaylistBrowseQueryAbsent = {} satisfies PlaylistBrowseQuery;

export const omitPlaylistPlaylistBrowseQueryPresent = {
  "authorId": "me",
  "draftOrLive": "draft",
  "isPublished": true,
  "orderBy": "createdAt",
  "page": 2,
  "pageLimit": 2,
  "privacyLevel": "public",
  "resourceTypes": "00000000-0000-4000-8000-000000000001"
} satisfies PlaylistBrowseQuery;

export const omitPlaylistPlaylistCreateRequestAbsent = {
  "description": "text",
  "displayName": "text",
  "language": "text"
} satisfies PlaylistCreateRequest;

export const omitPlaylistPlaylistCreateRequestPresent = {
  "affiliations": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "ageRanges": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "categories": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "description": "text",
  "displayName": "text",
  "language": "text"
} satisfies PlaylistCreateRequest;

export const omitPlaylistPlaylistSearchQueryAbsent = {} satisfies PlaylistSearchQuery;

export const omitPlaylistPlaylistSearchQueryPresent = {
  "affiliations": "00000000-0000-4000-8000-000000000001",
  "ageRanges": "00000000-0000-4000-8000-000000000001",
  "authorId": "me",
  "authorName": "text",
  "categories": "00000000-0000-4000-8000-000000000001",
  "isPublished": true,
  "isRated": true,
  "items": "00000000-0000-4000-8000-000000000001",
  "language": "text",
  "otherKeywords": "text",
  "page": 2,
  "pageLimit": 2,
  "privacyLevel": "public",
  "q": "text",
  "resourceTypes": "00000000-0000-4000-8000-000000000001",
  "translatedKeywords": "text"
} satisfies PlaylistSearchQuery;

export const omitPlaylistPlaylistUpdateAdminDataRequestAbsent = {} satisfies PlaylistUpdateAdminDataRequest;

export const omitPlaylistPlaylistUpdateAdminDataRequestPresent = {
  "blocked": true,
  "curated": true,
  "premium": true,
  "rating": "one",
  "requiresSignature": true
} satisfies PlaylistUpdateAdminDataRequest;

export const omitPlaylistPlaylistUpdateDraftDataRequestAbsent = {} satisfies PlaylistUpdateDraftDataRequest;

export const omitPlaylistPlaylistUpdateDraftDataRequestPresent = {
  "affiliations": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "ageRanges": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "authorId": "00000000-0000-4000-8000-000000000001",
  "categories": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "description": "text",
  "displayName": "text",
  "items": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "language": "text",
  "otherKeywords": "text",
  "privacyLevel": "public"
} satisfies PlaylistUpdateDraftDataRequest;

export const omitPosterPlaySettingsAbsent = {
  "next": "ClickNext"
} satisfies PosterPlaySettings;

export const omitPosterPlaySettingsPresent = {
  "after_link": "CarryOn",
  "next": "ClickNext"
} satisfies PosterPlaySettings;

export const omitPublicUserBrowsePublicUserFollowersQueryAbsent = {} satisfies BrowsePublicUserFollowersQuery;

export const omitPublicUserBrowsePublicUserFollowersQueryPresent = {
  "page": 2,
  "pageLimit": 2
} satisfies BrowsePublicUserFollowersQuery;

export const omitPublicUserBrowsePublicUserFollowingsQueryAbsent = {} satisfies BrowsePublicUserFollowingsQuery;

export const omitPublicUserBrowsePublicUserFollowingsQueryPresent = {
  "page": 2,
  "pageLimit": 2
} satisfies BrowsePublicUserFollowingsQuery;

export const omitPublicUserBrowsePublicUserJigsQueryAbsent = {} satisfies BrowsePublicUserJigsQuery;

export const omitPublicUserBrowsePublicUserJigsQueryPresent = {
  "page": 2,
  "pageLimit": 2
} satisfies BrowsePublicUserJigsQuery;

export const omitPublicUserBrowsePublicUserPlaylistsQueryAbsent = {} satisfies BrowsePublicUserPlaylistsQuery;

export const omitPublicUserBrowsePublicUserPlaylistsQueryPresent = {
  "page": 2,
  "pageLimit": 2
} satisfies BrowsePublicUserPlaylistsQuery;

export const omitPublicUserBrowsePublicUserResourcesQueryAbsent = {} satisfies BrowsePublicUserResourcesQuery;

export const omitPublicUserBrowsePublicUserResourcesQueryPresent = {
  "page": 2,
  "pageLimit": 2
} satisfies BrowsePublicUserResourcesQuery;

export const omitPublicUserPublicUserAbsent = {
  "badge": null,
  "circles": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "courseCount": 2,
  "familyName": "text",
  "following": true,
  "givenName": "text",
  "id": "00000000-0000-4000-8000-000000000001",
  "jigCount": 2,
  "playlistCount": 2,
  "profileImage": null,
  "resourceCount": 2,
  "totalAssetCount": 2,
  "username": "text"
} satisfies PublicUser;

export const omitPublicUserPublicUserPresent = {
  "badge": "masterTeacher",
  "bio": "text",
  "circles": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "countryLong": "text",
  "countryShort": "text",
  "courseCount": 2,
  "familyName": "text",
  "following": true,
  "givenName": "text",
  "id": "00000000-0000-4000-8000-000000000001",
  "jigCount": 2,
  "languagesSpoken": [
    "text"
  ],
  "organization": "text",
  "persona": [
    "text"
  ],
  "playlistCount": 2,
  "profileImage": "00000000-0000-4000-8000-000000000001",
  "resourceCount": 2,
  "totalAssetCount": 2,
  "username": "text"
} satisfies PublicUser;

export const omitPublicUserSearchPublicUserQueryAbsent = {} satisfies SearchPublicUserQuery;

export const omitPublicUserSearchPublicUserQueryPresent = {
  "bio": "text",
  "languagesSpoken": "text",
  "name": "text",
  "organization": "text",
  "page": 2,
  "pageLimit": 2,
  "persona": "text",
  "q": "text",
  "userId": "me",
  "username": "text"
} satisfies SearchPublicUserQuery;

export const omitPublicUserUserBrowseQueryAbsent = {
  "pageLimit": null
} satisfies PublicUserUserBrowseQuery;

export const omitPublicUserUserBrowseQueryPresent = {
  "badge": "masterTeacher",
  "circles": "00000000-0000-4000-8000-000000000001",
  "orderBy": "assetCount",
  "page": 2,
  "pageLimit": 2
} satisfies PublicUserUserBrowseQuery;

export const omitReportJigReportAbsent = {
  "createdAt": "2024-05-01T12:30:00Z",
  "id": "00000000-0000-4000-8000-000000000001",
  "jigId": "00000000-0000-4000-8000-000000000001",
  "reportType": "offensive"
} satisfies JigReport;

export const omitReportJigReportPresent = {
  "createdAt": "2024-05-01T12:30:00Z",
  "id": "00000000-0000-4000-8000-000000000001",
  "jigId": "00000000-0000-4000-8000-000000000001",
  "reportType": "offensive",
  "reporterEmail": "text",
  "reporterId": "00000000-0000-4000-8000-000000000001",
  "reporterName": "text"
} satisfies JigReport;

export const omitReportResourceReportAbsent = {
  "createdAt": "2024-05-01T12:30:00Z",
  "id": "00000000-0000-4000-8000-000000000001",
  "reportType": "offensive",
  "resourceId": "00000000-0000-4000-8000-000000000001"
} satisfies ResourceReport;

export const omitReportResourceReportPresent = {
  "createdAt": "2024-05-01T12:30:00Z",
  "id": "00000000-0000-4000-8000-000000000001",
  "reportType": "offensive",
  "reporterEmail": "text",
  "reporterId": "00000000-0000-4000-8000-000000000001",
  "reporterName": "text",
  "resourceId": "00000000-0000-4000-8000-000000000001"
} satisfies ResourceReport;

export const omitResourceListLikedRequestAbsent = {} satisfies ResourceListLikedRequest;

export const omitResourceListLikedRequestPresent = {
  "page": 2,
  "pageLimit": 2
} satisfies ResourceListLikedRequest;

export const omitResourceResourceBrowseQueryAbsent = {} satisfies ResourceBrowseQuery;

export const omitResourceResourceBrowseQueryPresent = {
  "authorId": "me",
  "blocked": true,
  "draftOrLive": "draft",
  "isPublished": true,
  "orderBy": "createdAt",
  "page": 2,
  "pageLimit": 2,
  "privacyLevel": "public",
  "resourceTypes": "00000000-0000-4000-8000-000000000001"
} satisfies ResourceBrowseQuery;

export const omitResourceResourceCreateRequestAbsent = {
  "description": "text",
  "displayName": "text",
  "language": "text"
} satisfies ResourceCreateRequest;

export const omitResourceResourceCreateRequestPresent = {
  "affiliations": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "ageRanges": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "categories": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "description": "text",
  "displayName": "text",
  "language": "text"
} satisfies ResourceCreateRequest;

export const omitResourceResourceSearchQueryAbsent = {} satisfies ResourceSearchQuery;

export const omitResourceResourceSearchQueryPresent = {
  "affiliations": "00000000-0000-4000-8000-000000000001",
  "ageRanges": "00000000-0000-4000-8000-000000000001",
  "authorId": "me",
  "authorName": "text",
  "blocked": true,
  "categories": "00000000-0000-4000-8000-000000000001",
  "isPublished": true,
  "isRated": true,
  "language": "text",
  "otherKeywords": "text",
  "page": 2,
  "pageLimit": 2,
  "privacyLevel": "public",
  "q": "text",
  "resourceTypes": "00000000-0000-4000-8000-000000000001",
  "translatedKeywords": "text"
} satisfies ResourceSearchQuery;

export const omitResourceResourceUpdateAdminDataRequestAbsent = {} satisfies ResourceUpdateAdminDataRequest;

export const omitResourceResourceUpdateAdminDataRequestPresent = {
  "blocked": true,
  "curated": true,
  "premium": true,
  "rating": "one"
} satisfies ResourceUpdateAdminDataRequest;

export const omitResourceResourceUpdateDraftDataRequestAbsent = {} satisfies ResourceUpdateDraftDataRequest;

export const omitResourceResourceUpdateDraftDataRequestPresent = {
  "affiliations": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "ageRanges": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "authorId": "00000000-0000-4000-8000-000000000001",
  "categories": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "description": "text",
  "displayName": "text",
  "language": "text",
  "otherKeywords": "text",
  "privacyLevel": "public"
} satisfies ResourceUpdateDraftDataRequest;

export const omitSearchWebImageSearchQueryAbsent = {
  "q": "text"
} satisfies WebImageSearchQuery;

export const omitSearchWebImageSearchQueryPresent = {
  "imageType": "clipart",
  "q": "text"
} satisfies WebImageSearchQuery;

export const omitSessionCreateSessionResponseAbsent = {
  "register": {
    "csrf": "text"
  }
} satisfies CreateSessionResponse;

export const omitSessionCreateSessionResponsePresent = {
  "register": {
    "csrf": "text",
    "needs_email_verification": true,
    "oauth_profile": {
      "email": "text",
      "familyName": "text",
      "givenName": "text",
      "locale": "text",
      "name": "text",
      "profilePicture": "text"
    }
  }
} satisfies CreateSessionResponse;

export const omitSlideSlideAbsent = {
  "design": {
    "bgs": [
      "text"
    ],
    "stickers": [
      {
        "animation": {
          "once": true,
          "tap": true
        },
        "audio_filename": "text",
        "filename": "text",
        "hide": true,
        "hide_toggle": "once",
        "kind": "background",
        "override_size": [
          1.5,
          1.5
        ],
        "transform_matrix": [
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5
        ]
      }
    ]
  },
  "image_full": "text"
} satisfies Slide;

export const omitSlideSlidePresent = {
  "activity": {
    "ask_questions": {
      "items": [
        {
          "answer_filename": "text",
          "hotspot": {
            "shape": {
              "Rect": [
                1.5,
                1.5
              ]
            },
            "transform_matrix": [
              1.5,
              1.5,
              1.5,
              1.5,
              1.5,
              1.5,
              1.5,
              1.5,
              1.5,
              1.5,
              1.5,
              1.5,
              1.5,
              1.5,
              1.5,
              1.5
            ]
          },
          "question_filename": "text",
          "wrong_filename": "text"
        }
      ]
    }
  },
  "design": {
    "bgs": [
      "text"
    ],
    "stickers": [
      {
        "animation": {
          "once": true,
          "tap": true
        },
        "audio_filename": "text",
        "filename": "text",
        "hide": true,
        "hide_toggle": "once",
        "kind": "background",
        "override_size": [
          1.5,
          1.5
        ],
        "transform_matrix": [
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5,
          1.5
        ]
      }
    ]
  },
  "image_full": "text"
} satisfies Slide;

export const omitTracingAlphabetUpdateRequestAbsent = {} satisfies TracingAlphabetUpdateRequest;

export const omitTracingAlphabetUpdateRequestPresent = {
  "direction": "rtl",
  "has_case": false,
  "name": "Yiddish"
} satisfies TracingAlphabetUpdateRequest;

export const omitUnitCourseUnitUpdateRequestAbsent = {
  "index": null
} satisfies CourseUnitUpdateRequest;

export const omitUnitCourseUnitUpdateRequestPresent = {
  "description": "text",
  "displayName": "text",
  "imageId": "00000000-0000-4000-8000-000000000001",
  "index": 2
} satisfies CourseUnitUpdateRequest;

export const omitUpdateImageGenerationSettingsRequestAbsent = {} satisfies UpdateImageGenerationSettingsRequest;

export const omitUpdateImageGenerationSettingsRequestPresent = {
  "maxPerDay": 2,
  "maxTotalDollars": 3,
  "model": "Fast"
} satisfies UpdateImageGenerationSettingsRequest;

export const omitUserCreateProfileRequestAbsent = {
  "family_name": "text",
  "given_name": "text",
  "language_app": "text",
  "language_emails": "text",
  "languages_spoken": [
    "text"
  ],
  "opt_into_edu_resources": true,
  "over_18": true,
  "timezone": "Asia/Jerusalem",
  "username": "text"
} satisfies CreateProfileRequest;

export const omitUserCreateProfileRequestPresent = {
  "affiliations": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "age_ranges": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "family_name": "text",
  "given_name": "text",
  "language_app": "text",
  "language_emails": "text",
  "languages_spoken": [
    "text"
  ],
  "location": {
    "k": 1
  },
  "opt_into_edu_resources": true,
  "organization": "text",
  "over_18": true,
  "persona": [
    "text"
  ],
  "profile_image_url": "text",
  "subjects": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "timezone": "Asia/Jerusalem",
  "username": "text"
} satisfies CreateProfileRequest;

export const omitUserPatchProfileAdminDataRequestAbsent = {
  "email": "text"
} satisfies PatchProfileAdminDataRequest;

export const omitUserPatchProfileAdminDataRequestPresent = {
  "badge": "masterTeacher",
  "blocked": true,
  "email": "text"
} satisfies PatchProfileAdminDataRequest;

export const omitUserPatchProfileRequestAbsent = {} satisfies PatchProfileRequest;

export const omitUserPatchProfileRequestPresent = {
  "affiliations": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "age_ranges": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "bio": "text",
  "bio_public": true,
  "family_name": "text",
  "given_name": "text",
  "language_app": "text",
  "language_emails": "text",
  "languages_spoken": [
    "text"
  ],
  "languages_spoken_public": true,
  "location": {
    "k": 1
  },
  "location_public": true,
  "opt_into_edu_resources": true,
  "organization": "text",
  "organization_public": true,
  "persona": [
    "text"
  ],
  "persona_public": true,
  "profile_image": "00000000-0000-4000-8000-000000000001",
  "subjects": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "timezone": "Asia/Jerusalem",
  "username": "text"
} satisfies PatchProfileRequest;

export const omitUserUserBrowseQueryAbsent = {} satisfies UserUserBrowseQuery;

export const omitUserUserBrowseQueryPresent = {
  "badge": "masterTeacher",
  "blocked": true,
  "flagged": true,
  "page": 2,
  "pageLimit": 2,
  "userId": "00000000-0000-4000-8000-000000000001"
} satisfies UserUserBrowseQuery;

export const omitUserUserImageListQueryAbsent = {} satisfies UserImageListQuery;

export const omitUserUserImageListQueryPresent = {
  "after": "00000000-0000-4000-8000-000000000001",
  "kind": "Canvas",
  "q": "text"
} satisfies UserImageListQuery;

export const omitUserUserLookupQueryAbsent = {} satisfies UserLookupQuery;

export const omitUserUserLookupQueryPresent = {
  "id": "00000000-0000-4000-8000-000000000001",
  "name": "text"
} satisfies UserLookupQuery;

export const omitUserUserProfileAbsent = {
  "badge": null,
  "bio": "text",
  "bio_public": true,
  "course_count": 2,
  "created_at": "2024-05-01T12:30:00Z",
  "daily_jig_play_count": 2,
  "email": "text",
  "family_name": "text",
  "given_name": "text",
  "id": "00000000-0000-4000-8000-000000000001",
  "is_oauth": true,
  "jig_count": 2,
  "language_app": "text",
  "language_emails": "text",
  "languages_spoken": [
    "text"
  ],
  "languages_spoken_public": true,
  "location_public": true,
  "opt_into_edu_resources": true,
  "organization_public": true,
  "over_18": true,
  "persona_public": true,
  "playlist_count": 2,
  "profile_image": null,
  "resource_count": 2,
  "timezone": "Asia/Jerusalem",
  "total_asset_count": 2,
  "total_jig_count": 2,
  "username": "text"
} satisfies UserProfile;

export const omitUserUserProfilePresent = {
  "account_summary": {
    "account_id": "00000000-0000-4000-8000-000000000001",
    "is_admin": true,
    "overdue": true,
    "overridden": true,
    "plan_tier": "Free",
    "plan_type": "individual-basic-monthly",
    "school_id": "00000000-0000-4000-8000-000000000001",
    "school_name": "text",
    "subscription_status": "Inactive",
    "verified": true
  },
  "affiliations": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "age_ranges": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "badge": "masterTeacher",
  "bio": "text",
  "bio_public": true,
  "circles": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "course_count": 2,
  "created_at": "2024-05-01T12:30:00Z",
  "daily_jig_play_count": 2,
  "email": "text",
  "family_name": "text",
  "given_name": "text",
  "id": "00000000-0000-4000-8000-000000000001",
  "is_oauth": true,
  "jig_count": 2,
  "language_app": "text",
  "language_emails": "text",
  "languages_spoken": [
    "text"
  ],
  "languages_spoken_public": true,
  "location": {
    "k": 1
  },
  "location_public": true,
  "opt_into_edu_resources": true,
  "organization": "text",
  "organization_public": true,
  "over_18": true,
  "persona": [
    "text"
  ],
  "persona_public": true,
  "playlist_count": 2,
  "profile_image": "00000000-0000-4000-8000-000000000001",
  "resource_count": 2,
  "scopes": [
    "Admin"
  ],
  "subjects": [
    "00000000-0000-4000-8000-000000000001"
  ],
  "timezone": "Asia/Jerusalem",
  "total_asset_count": 2,
  "total_jig_count": 2,
  "updated_at": "2024-05-01T12:30:00Z",
  "username": "text"
} satisfies UserProfile;

export const omitUserUserSearchQueryAbsent = {} satisfies UserSearchQuery;

export const omitUserUserSearchQueryPresent = {
  "blocked": true,
  "flagged": true,
  "page": 2,
  "pageLimit": 2,
  "q": "text",
  "userId": "00000000-0000-4000-8000-000000000001"
} satisfies UserSearchQuery;

export const omitWordPuzzlesContentAbsent = {
  "base": {
    "backgrounds": {
      "layer_1": null,
      "layer_2": null
    },
    "feedback": {
      "audio": null,
      "text": "Match the pairs"
    },
    "instructions": {
      "audio": null,
      "text": "Match the pairs"
    },
    "stickers": [],
    "theme": "Chalkboard"
  },
  "crossword": null,
  "editor_state": {
    "step": "Two",
    "steps_completed": [
      "One"
    ]
  },
  "mode": "WordSearch",
  "play_settings": {
    "check_answers": "AtTheEnd",
    "crossword_input": "Keyboard",
    "directions": {
      "across": true,
      "backwards": false,
      "diagonal": false,
      "down": true
    },
    "hints": true,
    "play_word_sound": true,
    "show_score": true,
    "timer": "CountUp",
    "word_list_shows": "Clues"
  },
  "topic": {
    "age": "Ages7To9",
    "language": "English",
    "text": "Chanukah"
  },
  "word_search": null,
  "words": [
    {
      "audio": null,
      "clue": {
        "audio": null,
        "image": null,
        "origin": "Suggested",
        "text": "How many nights is Chanukah?"
      },
      "id": "00000000-0000-4000-8000-000000000001",
      "image": null,
      "origin": "Suggested",
      "text": "Eight"
    }
  ]
} satisfies WordPuzzlesContent;

export const omitWordPuzzlesContentPresent = {
  "assess_review": {
    "ai_mode": "Crossword",
    "questions_per_play": 8
  },
  "base": {
    "backgrounds": {
      "layer_1": null,
      "layer_2": null
    },
    "feedback": {
      "audio": null,
      "text": "Match the pairs"
    },
    "instructions": {
      "audio": null,
      "text": "Match the pairs"
    },
    "stickers": [],
    "theme": "Chalkboard"
  },
  "crossword": null,
  "editor_state": {
    "step": "Two",
    "steps_completed": [
      "One"
    ]
  },
  "mode": "WordSearch",
  "play_settings": {
    "check_answers": "AtTheEnd",
    "crossword_input": "Keyboard",
    "directions": {
      "across": true,
      "backwards": false,
      "diagonal": false,
      "down": true
    },
    "hints": true,
    "play_word_sound": true,
    "show_score": true,
    "timer": "CountUp",
    "word_list_shows": "Clues"
  },
  "topic": {
    "age": "Ages7To9",
    "language": "English",
    "text": "Chanukah"
  },
  "word_search": null,
  "words": [
    {
      "audio": null,
      "clue": {
        "audio": null,
        "image": null,
        "origin": "Suggested",
        "text": "How many nights is Chanukah?"
      },
      "id": "00000000-0000-4000-8000-000000000001",
      "image": null,
      "origin": "Suggested",
      "text": "Eight"
    }
  ]
} satisfies WordPuzzlesContent;

export const omitWordPuzzlesSuggestCluesRequestAbsent = {
  "age": "Ages7To9",
  "language": "Hebrew",
  "topic": "Chanukah",
  "words": [
    "נר"
  ]
} satisfies SuggestCluesRequest;

export const omitWordPuzzlesSuggestCluesRequestPresent = {
  "age": "Ages7To9",
  "clue_language": "English",
  "language": "Hebrew",
  "topic": "Chanukah",
  "words": [
    "נר"
  ]
} satisfies SuggestCluesRequest;

export const omitWordPuzzlesTopicAbsent = {
  "age": "Ages7To9",
  "language": "Hebrew",
  "text": "Chanukah"
} satisfies Topic;

export const omitWordPuzzlesTopicPresent = {
  "age": "Ages7To9",
  "clue_language": "English",
  "language": "Hebrew",
  "text": "Chanukah"
} satisfies Topic;

export const publishAt = {
  "At": "2024-05-01T12:30:00Z"
} satisfies Publish;

export const questionBankResponse = {
  "activities": [
    {
      "kind": "CardQuiz",
      "questions_per_play": 6,
      "stable_module_id": "00000000-0000-4000-8000-00000000005b"
    }
  ],
  "bank": {
    "brief": {
      "activities": [
        "CardQuiz",
        "Matching",
        "WordPuzzles"
      ],
      "age_band": "7-9",
      "age_ranges": [
        "00000000-0000-4000-8000-000000000071"
      ],
      "allow_general_knowledge": true,
      "difficulty": "Hard",
      "jig_type": "assess_review",
      "language": "he",
      "question_count": 20,
      "source_capacity": 12,
      "source_ids": [
        "00000000-0000-4000-8000-000000000501",
        "00000000-0000-4000-8000-000000000502"
      ],
      "sources": [
        {
          "kind": "Pdf",
          "name": "Lesson.pdf",
          "pages": 4
        },
        {
          "kind": "Link",
          "name": "example.org",
          "pages": null
        }
      ],
      "sources_done": true,
      "theme": "HebrewReading",
      "topic": "Chanukah"
    },
    "questions": [
      {
        "answer": "Eight",
        "audio": {
          "id": "00000000-0000-4000-8000-0000000000a1",
          "lib": "User"
        },
        "fits": [
          "CardQuiz",
          "Matching",
          "Memory",
          "Flashcards",
          "WordPuzzles"
        ],
        "id": "00000000-0000-4000-8000-0000000009e1",
        "question": "How many nights is Chanukah?",
        "source_ref": "Lesson p.2"
      },
      {
        "answer": "A dreidel with four sides",
        "audio": null,
        "fits": [
          "CardQuiz",
          "Matching",
          "Memory",
          "Flashcards"
        ],
        "id": "00000000-0000-4000-8000-0000000009e2",
        "question": "What do we spin?",
        "source_ref": null
      }
    ],
    "sources": [
      {
        "kind": "Pdf",
        "name": "Lesson.pdf",
        "pages": 4
      }
    ]
  },
  "settings": {
    "reshuffle_every_play": false,
    "topic": "Chanukah"
  },
  "unfinished_job": "00000000-0000-4000-8000-00000000010b"
} satisfies QuestionBankResponse;

export const questionBankUpdateRequest = {
  "questions": [
    {
      "answer": "Eight",
      "audio": {
        "id": "00000000-0000-4000-8000-0000000000a1",
        "lib": "User"
      },
      "id": "00000000-0000-4000-8000-0000000009e1",
      "question": "How many nights is Chanukah?",
      "source_ref": "Lesson p.2"
    }
  ]
} satisfies QuestionBankUpdateRequest;

export const r2CategoryLeaf = {
  "created_at": "2024-05-01T12:30:00Z",
  "id": "00000000-0000-4000-8000-0000000000c1",
  "name": "Holidays",
  "updated_at": null,
  "user_scopes": [
    "ManageCategory"
  ]
} satisfies Category;

export const r2CategoryWithChildren = {
  "children": [
    {
      "created_at": "2024-05-01T12:30:00Z",
      "id": "00000000-0000-4000-8000-0000000000c1",
      "name": "Holidays",
      "updated_at": null,
      "user_scopes": [
        "ManageCategory"
      ]
    }
  ],
  "created_at": "2024-05-01T12:30:00Z",
  "id": "00000000-0000-4000-8000-0000000000c2",
  "name": "Calendar",
  "updated_at": null,
  "user_scopes": [
    "ManageCategory"
  ]
} satisfies Category;

export const r2SessionRegisterNeedsVerification = {
  "register": {
    "csrf": "csrf-token",
    "needs_email_verification": true
  }
} satisfies CreateSessionResponse;

export const r2SessionRegisterVerified = {
  "register": {
    "csrf": "csrf-token"
  }
} satisfies CreateSessionResponse;

export const r2UserProfileListsEmpty = {
  "badge": "masterTeacher",
  "bio": "",
  "bio_public": false,
  "course_count": 0,
  "created_at": "2024-05-01T12:30:00Z",
  "daily_jig_play_count": 3,
  "email": "t@example.org",
  "family_name": "Acher",
  "given_name": "Te",
  "id": "00000000-0000-4000-8000-00000000000e",
  "is_oauth": false,
  "jig_count": 4294967303,
  "language_app": "en",
  "language_emails": "en",
  "languages_spoken": [
    "en",
    "he"
  ],
  "languages_spoken_public": false,
  "location": {
    "input": "Jerusalem"
  },
  "location_public": false,
  "opt_into_edu_resources": true,
  "organization": "Hillel",
  "organization_public": false,
  "over_18": true,
  "persona_public": false,
  "playlist_count": 0,
  "profile_image": null,
  "resource_count": 0,
  "timezone": "Asia/Jerusalem",
  "total_asset_count": 4294967303,
  "total_jig_count": 4294967303,
  "username": "teacher"
} satisfies UserProfile;

export const r2UserProfileListsFull = {
  "affiliations": [
    "00000000-0000-4000-8000-000000000072"
  ],
  "age_ranges": [
    "00000000-0000-4000-8000-000000000071"
  ],
  "badge": "masterTeacher",
  "bio": "",
  "bio_public": false,
  "circles": [
    "00000000-0000-4000-8000-0000000000c0"
  ],
  "course_count": 0,
  "created_at": "2024-05-01T12:30:00Z",
  "daily_jig_play_count": 3,
  "email": "t@example.org",
  "family_name": "Acher",
  "given_name": "Te",
  "id": "00000000-0000-4000-8000-00000000000e",
  "is_oauth": false,
  "jig_count": 4294967303,
  "language_app": "en",
  "language_emails": "en",
  "languages_spoken": [
    "en",
    "he"
  ],
  "languages_spoken_public": false,
  "location": {
    "input": "Jerusalem"
  },
  "location_public": false,
  "opt_into_edu_resources": true,
  "organization": "Hillel",
  "organization_public": false,
  "over_18": true,
  "persona": [
    "Teacher"
  ],
  "persona_public": false,
  "playlist_count": 0,
  "profile_image": null,
  "resource_count": 0,
  "scopes": [
    "ManageSelfAsset"
  ],
  "subjects": [
    "00000000-0000-4000-8000-000000000051"
  ],
  "timezone": "Asia/Jerusalem",
  "total_asset_count": 4294967303,
  "total_jig_count": 4294967303,
  "username": "teacher"
} satisfies UserProfile;

export const sayItListenQuery = {
  "language": "Hebrew"
} satisfies ListenQuery;

export const sayItListenResponse = {
  "heard": "שבת שלום"
} satisfies ListenResponse;

export const sayItSuggestSayingsRequest = {
  "count": 5,
  "description": "Shabbat greetings for first grade",
  "exclude": [
    "שַׁבָּת שָׁלוֹם"
  ],
  "language": "Hebrew",
  "pronunciation": "Ashkenazi",
  "unit": "Sentences"
} satisfies SuggestSayingsRequest;

export const sayItSuggestSayingsResponse = {
  "sayings": [
    {
      "text": "גּוּט שַׁבֵּת",
      "transliteration": "Gut Shabbos"
    }
  ]
} satisfies SuggestSayingsResponse;

export const schoolNameValue = "Hillel Day School" satisfies SchoolNameValue;

export const searchSettingsResponse = {
  "contentTranslationCharBudget": 4294967303,
  "contentTranslationCharsUsed": 125000,
  "contentTranslationEnabled": true,
  "contentTranslationLanguages": [
    "en",
    "iw"
  ],
  "estimate": {
    "chars": 2500000,
    "costUsd": 50.5,
    "jigCount": 1200
  }
} satisfies SearchSettingsResponse;

export const serviceErrorDisabled = {
  "DisabledService": "Algolia"
} satisfies ServiceError;

export const serviceErrorForbidden = "Forbidden" satisfies ServiceError;

export const serviceErrorInternal = "InternalServerError" satisfies ServiceError;

export const serviceErrorNotFound = "ResourceNotFound" satisfies ServiceError;

export const sessionLogin = {
  "login": {
    "csrf": "csrf-token"
  }
} satisfies CreateSessionResponse;

export const storedAlefBetWheel = {
  "content": {
    "base": {
      "backgrounds": {
        "layer_1": null,
        "layer_2": null
      },
      "feedback": {
        "audio": null,
        "text": null
      },
      "instructions": {
        "audio": {
          "id": "00000000-0000-4000-8000-0000000000a1",
          "lib": "User"
        },
        "text": "Build each word"
      },
      "stickers": [
        {
          "Text": {
            "hidden": null,
            "hover_animation": null,
            "transform": {
              "origin": [
                0.0,
                0.0,
                0.0
              ],
              "rotation": [
                0.0,
                0.0,
                0.0,
                1.0
              ],
              "scale": [
                1.0,
                1.0,
                1.0
              ],
              "translation": [
                0.0,
                0.0,
                0.0
              ]
            },
            "value": "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}"
          }
        }
      ],
      "theme": "Chalkboard"
    },
    "editor_state": {
      "step": "One",
      "steps_completed": [
        "One"
      ]
    },
    "letters": [
      "Dalet",
      "Gimel"
    ],
    "mode": "WordBuilder",
    "play_settings": {
      "allow_skip": true,
      "balloon_speed": "Slow",
      "blend_slider": true,
      "play_sounds": true,
      "play_words": true,
      "rounds": 5,
      "show_english": true,
      "time_limit": 30,
      "tricky": true,
      "tries": 3
    },
    "sounds": [
      {
        "letter": "Dalet",
        "vowel": "Kamatz"
      }
    ],
    "vowels": [
      "Kamatz"
    ],
    "words": [
      {
        "audio": null,
        "id": "00000000-0000-4000-8000-000000000091",
        "image": null,
        "meaning": "fish",
        "parts": [
          {
            "sound": {
              "letter": "Dalet",
              "vowel": "Kamatz"
            },
            "text": "דָּ"
          },
          {
            "sound": {
              "letter": "Gimel",
              "vowel": null
            },
            "text": "ג"
          }
        ],
        "text": "דָּג"
      }
    ]
  }
} satisfies AlefBetWheelModuleData;

export const storedCardQuiz = {
  "content": {
    "base": {
      "background": {
        "Color": {
          "a": 255,
          "b": 30,
          "g": 20,
          "r": 10
        }
      },
      "editor_state": {
        "step": "One",
        "steps_completed": [
          "One"
        ]
      },
      "feedback": {
        "audio": null,
        "text": null
      },
      "instructions": {
        "audio": {
          "id": "00000000-0000-4000-8000-0000000000a1",
          "lib": "User"
        },
        "text": "Find the pairs"
      },
      "mode": "Riddles",
      "pairs": [
        [
          {
            "audio": {
              "id": "00000000-0000-4000-8000-0000000000a1",
              "lib": "User"
            },
            "card_content": {
              "Text": "shalom"
            }
          },
          {
            "audio": null,
            "card_content": {
              "Image": {
                "id": "00000000-0000-4000-8000-00000000001a",
                "kind": "gif",
                "lib": "Global"
              }
            }
          }
        ]
      ],
      "theme": "Chalkboard"
    },
    "player_settings": {
      "n_choices": 3,
      "n_rounds": 3,
      "swap": false,
      "time_limit": null
    }
  }
} satisfies CardQuizModuleData;

export const storedCover = {
  "content": {
    "audio": null,
    "base": {
      "backgrounds": {
        "layer_1": {
          "Image": {
            "id": "00000000-0000-4000-8000-00000000001a",
            "kind": "gif",
            "lib": "Global"
          }
        },
        "layer_2": null
      },
      "feedback": {
        "audio": null,
        "text": null
      },
      "instructions": {
        "audio": {
          "id": "00000000-0000-4000-8000-0000000000a1",
          "lib": "User"
        },
        "text": "Look closely"
      },
      "stickers": [
        {
          "Text": {
            "hidden": null,
            "hover_animation": null,
            "transform": {
              "origin": [
                0.0,
                0.0,
                0.0
              ],
              "rotation": [
                0.0,
                0.0,
                0.0,
                1.0
              ],
              "scale": [
                1.0,
                1.0,
                1.0
              ],
              "translation": [
                0.0,
                0.0,
                0.0
              ]
            },
            "value": "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}"
          }
        },
        {
          "Text": {
            "hidden": {
              "OnClick": "FadeInTop"
            },
            "hover_animation": "Grow",
            "transform": {
              "origin": [
                0.0,
                0.0,
                0.0
              ],
              "rotation": [
                0.0,
                0.0,
                0.0,
                1.0
              ],
              "scale": [
                1.0,
                1.0,
                1.0
              ],
              "translation": [
                0.0,
                0.0,
                0.0
              ]
            },
            "value": "{\"version\":\"0.1.0\",\"content\":[]}"
          }
        }
      ],
      "theme": "Chalkboard"
    },
    "editor_state": {
      "step": "One",
      "steps_completed": [
        "One"
      ]
    },
    "play_settings": {
      "next": "Auto"
    }
  }
} satisfies CoverModuleData;

export const storedDigSite = {
  "content": {
    "artifacts": [
      {
        "audio": null,
        "id": "00000000-0000-4000-8000-0000000000d1",
        "image": null,
        "info": "A scarab is a beetle.",
        "model": "scarab",
        "name": "Scarab"
      },
      {
        "audio": {
          "id": "00000000-0000-4000-8000-0000000000a1",
          "lib": "User"
        },
        "id": "00000000-0000-4000-8000-0000000000d2",
        "image": {
          "id": "00000000-0000-4000-8000-00000000001a",
          "kind": "gif",
          "lib": "Global"
        },
        "info": "",
        "model": null,
        "name": "Boat"
      }
    ],
    "editor_state": {
      "step": "One",
      "steps_completed": [
        "One"
      ]
    },
    "instructions": {
      "audio": {
        "id": "00000000-0000-4000-8000-0000000000a1",
        "lib": "User"
      },
      "text": "Find everything"
    },
    "period": {
      "dates": "About 3100 to 30 BCE",
      "landscape": "Desert",
      "location": "The Nile valley",
      "name": "Ancient Egypt"
    },
    "play_settings": {
      "artifacts_per_round": 2,
      "grid_size": 3,
      "listen_to_end": false,
      "show_text": false
    },
    "starter": "AncientEgypt",
    "theme": "Chalkboard"
  }
} satisfies DigSiteModuleData;

export const storedDragDrop = {
  "content": {
    "backgrounds": {
      "layer_1": null,
      "layer_2": null
    },
    "editor_state": {
      "step": "One",
      "steps_completed": [
        "One"
      ]
    },
    "feedback": {
      "audio": null,
      "text": null
    },
    "instructions": {
      "audio": {
        "id": "00000000-0000-4000-8000-0000000000a1",
        "lib": "User"
      },
      "text": "Drag the words"
    },
    "items": [
      {
        "kind": "Static",
        "sticker": {
          "Text": {
            "hidden": null,
            "hover_animation": null,
            "transform": {
              "origin": [
                0.0,
                0.0,
                0.0
              ],
              "rotation": [
                0.0,
                0.0,
                0.0,
                1.0
              ],
              "scale": [
                1.0,
                1.0,
                1.0
              ],
              "translation": [
                0.0,
                0.0,
                0.0
              ]
            },
            "value": "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}"
          }
        }
      },
      {
        "kind": {
          "Interactive": {
            "audio": {
              "id": "00000000-0000-4000-8000-0000000000a1",
              "lib": "User"
            },
            "target_transform": {
              "origin": [
                0.0,
                0.0,
                0.0
              ],
              "rotation": [
                0.0,
                0.0,
                0.0,
                1.0
              ],
              "scale": [
                1.0,
                1.0,
                1.0
              ],
              "translation": [
                0.0,
                0.0,
                0.0
              ]
            }
          }
        },
        "sticker": {
          "Text": {
            "hidden": {
              "OnClick": "FadeInTop"
            },
            "hover_animation": "Grow",
            "transform": {
              "origin": [
                0.0,
                0.0,
                0.0
              ],
              "rotation": [
                0.0,
                0.0,
                0.0,
                1.0
              ],
              "scale": [
                1.0,
                1.0,
                1.0
              ],
              "translation": [
                0.0,
                0.0,
                0.0
              ]
            },
            "value": "{\"version\":\"0.1.0\",\"content\":[]}"
          }
        }
      }
    ],
    "mode": "SettingTable",
    "play_settings": {
      "hint": "None",
      "time_limit": null
    },
    "target_areas": [
      {
        "trace": {
          "audio": {
            "id": "00000000-0000-4000-8000-0000000000a1",
            "lib": "User"
          },
          "kind": "Correct",
          "shape": {
            "Rect": [
              0.25,
              0.5
            ]
          },
          "text": "door",
          "transform": {
            "origin": [
              0.0,
              0.0,
              0.0
            ],
            "rotation": [
              0.0,
              0.0,
              0.0,
              1.0
            ],
            "scale": [
              1.0,
              1.0,
              1.0
            ],
            "translation": [
              0.0,
              0.0,
              0.0
            ]
          }
        }
      }
    ],
    "theme": "Chalkboard"
  }
} satisfies DragDropModuleData;

export const storedEmbed = {
  "content": {
    "base": {
      "backgrounds": {
        "layer_1": {
          "Image": {
            "id": "00000000-0000-4000-8000-00000000001a",
            "kind": "gif",
            "lib": "Global"
          }
        },
        "layer_2": null
      },
      "feedback": {
        "audio": null,
        "text": null
      },
      "instructions": {
        "audio": {
          "id": "00000000-0000-4000-8000-0000000000a1",
          "lib": "User"
        },
        "text": "Look closely"
      },
      "stickers": [
        {
          "Text": {
            "hidden": null,
            "hover_animation": null,
            "transform": {
              "origin": [
                0.0,
                0.0,
                0.0
              ],
              "rotation": [
                0.0,
                0.0,
                0.0,
                1.0
              ],
              "scale": [
                1.0,
                1.0,
                1.0
              ],
              "translation": [
                0.0,
                0.0,
                0.0
              ]
            },
            "value": "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}"
          }
        },
        {
          "Text": {
            "hidden": {
              "OnClick": "FadeInTop"
            },
            "hover_animation": "Grow",
            "transform": {
              "origin": [
                0.0,
                0.0,
                0.0
              ],
              "rotation": [
                0.0,
                0.0,
                0.0,
                1.0
              ],
              "scale": [
                1.0,
                1.0,
                1.0
              ],
              "translation": [
                0.0,
                0.0,
                0.0
              ]
            },
            "value": "{\"version\":\"0.1.0\",\"content\":[]}"
          }
        }
      ],
      "theme": "Chalkboard"
    },
    "editor_state": {
      "step": "One",
      "steps_completed": [
        "One"
      ]
    },
    "mode": "Quiz"
  }
} satisfies EmbedModuleData;

export const storedFindAnswer = {
  "content": {
    "base": {
      "backgrounds": {
        "layer_1": {
          "Image": {
            "id": "00000000-0000-4000-8000-00000000001a",
            "kind": "gif",
            "lib": "Global"
          }
        },
        "layer_2": null
      },
      "feedback": {
        "audio": null,
        "text": null
      },
      "instructions": {
        "audio": {
          "id": "00000000-0000-4000-8000-0000000000a1",
          "lib": "User"
        },
        "text": "Look closely"
      },
      "stickers": [
        {
          "Text": {
            "hidden": null,
            "hover_animation": null,
            "transform": {
              "origin": [
                0.0,
                0.0,
                0.0
              ],
              "rotation": [
                0.0,
                0.0,
                0.0,
                1.0
              ],
              "scale": [
                1.0,
                1.0,
                1.0
              ],
              "translation": [
                0.0,
                0.0,
                0.0
              ]
            },
            "value": "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}"
          }
        },
        {
          "Text": {
            "hidden": null,
            "hover_animation": null,
            "transform": {
              "origin": [
                0.0,
                0.0,
                0.0
              ],
              "rotation": [
                0.0,
                0.0,
                0.0,
                1.0
              ],
              "scale": [
                1.0,
                1.0,
                1.0
              ],
              "translation": [
                0.0,
                -0.35,
                0.0
              ]
            },
            "value": "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Questions appear here / שאלות מופיעות כאן\",\"element\":\"P2\"}]}]}"
          }
        },
        {
          "Text": {
            "hidden": {
              "OnClick": "FadeInTop"
            },
            "hover_animation": "Grow",
            "transform": {
              "origin": [
                0.0,
                0.0,
                0.0
              ],
              "rotation": [
                0.0,
                0.0,
                0.0,
                1.0
              ],
              "scale": [
                1.0,
                1.0,
                1.0
              ],
              "translation": [
                0.0,
                0.0,
                0.0
              ]
            },
            "value": "{\"version\":\"0.1.0\",\"content\":[]}"
          }
        }
      ],
      "theme": "Chalkboard"
    },
    "editor_state": {
      "step": "One",
      "steps_completed": [
        "One"
      ]
    },
    "mode": "MultipleChoice",
    "play_settings": {
      "n_attempts": 3,
      "ordering": "InOrder",
      "time_limit": null
    },
    "question_field": {
      "Text": 1
    },
    "questions": [
      {
        "correct_audio": null,
        "incorrect_audio": null,
        "question_audio": {
          "id": "00000000-0000-4000-8000-0000000000a1",
          "lib": "User"
        },
        "question_text": "Where is the door?",
        "title": "Q1",
        "traces": [
          {
            "audio": {
              "id": "00000000-0000-4000-8000-0000000000a1",
              "lib": "User"
            },
            "kind": "Correct",
            "shape": {
              "Rect": [
                0.25,
                0.5
              ]
            },
            "text": "door",
            "transform": {
              "origin": [
                0.0,
                0.0,
                0.0
              ],
              "rotation": [
                0.0,
                0.0,
                0.0,
                1.0
              ],
              "scale": [
                1.0,
                1.0,
                1.0
              ],
              "translation": [
                0.0,
                0.0,
                0.0
              ]
            }
          }
        ]
      }
    ]
  }
} satisfies FindAnswerModuleData;

export const storedFlashcards = {
  "content": {
    "base": {
      "background": {
        "Color": {
          "a": 255,
          "b": 30,
          "g": 20,
          "r": 10
        }
      },
      "editor_state": {
        "step": "One",
        "steps_completed": [
          "One"
        ]
      },
      "feedback": {
        "audio": null,
        "text": null
      },
      "instructions": {
        "audio": {
          "id": "00000000-0000-4000-8000-0000000000a1",
          "lib": "User"
        },
        "text": "Find the pairs"
      },
      "mode": "Translate",
      "pairs": [
        [
          {
            "audio": {
              "id": "00000000-0000-4000-8000-0000000000a1",
              "lib": "User"
            },
            "card_content": {
              "Text": "shalom"
            }
          },
          {
            "audio": null,
            "card_content": {
              "Image": {
                "id": "00000000-0000-4000-8000-00000000001a",
                "kind": "gif",
                "lib": "Global"
              }
            }
          }
        ]
      ],
      "theme": "Chalkboard"
    },
    "player_settings": {
      "display_mode": "Double",
      "swap": false,
      "view_pairs": null
    }
  }
} satisfies FlashcardsModuleData;

export const storedHtmlPackage = {
  "content": {
    "editor_state": {
      "step": "One",
      "steps_completed": [
        "One"
      ]
    },
    "instructions": {
      "audio": null,
      "text": "Find the way out"
    },
    "package": {
      "id": "00000000-0000-4000-8000-00000000006a",
      "name": "Maze"
    },
    "theme": "Chalkboard",
    "upload": "00000000-0000-4000-8000-00000000006b"
  }
} satisfies HtmlPackageModuleData;

export const storedLegacy = {
  "game_id": "web-stories-1",
  "slide_id": "0"
} satisfies LegacyModuleData;

export const storedMatching = {
  "content": {
    "base": {
      "background": {
        "Color": {
          "a": 255,
          "b": 30,
          "g": 20,
          "r": 10
        }
      },
      "editor_state": {
        "step": "One",
        "steps_completed": [
          "One"
        ]
      },
      "feedback": {
        "audio": null,
        "text": null
      },
      "instructions": {
        "audio": {
          "id": "00000000-0000-4000-8000-0000000000a1",
          "lib": "User"
        },
        "text": "Find the pairs"
      },
      "mode": "WordsAndImages",
      "pairs": [
        [
          {
            "audio": {
              "id": "00000000-0000-4000-8000-0000000000a1",
              "lib": "User"
            },
            "card_content": {
              "Text": "shalom"
            }
          },
          {
            "audio": null,
            "card_content": {
              "Image": {
                "id": "00000000-0000-4000-8000-00000000001a",
                "kind": "gif",
                "lib": "Global"
              }
            }
          }
        ]
      ],
      "theme": "Chalkboard"
    },
    "player_settings": {
      "n_choices": 3,
      "n_rounds": 1,
      "swap": false,
      "time_limit": null
    }
  }
} satisfies MatchingModuleData;

export const storedMemory = {
  "content": {
    "base": {
      "background": {
        "Color": {
          "a": 255,
          "b": 30,
          "g": 20,
          "r": 10
        }
      },
      "editor_state": {
        "step": "One",
        "steps_completed": [
          "One"
        ]
      },
      "feedback": {
        "audio": null,
        "text": null
      },
      "instructions": {
        "audio": {
          "id": "00000000-0000-4000-8000-0000000000a1",
          "lib": "User"
        },
        "text": "Find the pairs"
      },
      "mode": "Duplicate",
      "pairs": [
        [
          {
            "audio": {
              "id": "00000000-0000-4000-8000-0000000000a1",
              "lib": "User"
            },
            "card_content": {
              "Text": "shalom"
            }
          },
          {
            "audio": null,
            "card_content": {
              "Image": {
                "id": "00000000-0000-4000-8000-00000000001a",
                "kind": "gif",
                "lib": "Global"
              }
            }
          }
        ]
      ],
      "theme": "Chalkboard"
    },
    "player_settings": {
      "pairs_to_display": null,
      "time_limit": null
    }
  }
} satisfies MemoryModuleData;

export const storedPoster = {
  "content": {
    "audio": null,
    "base": {
      "backgrounds": {
        "layer_1": {
          "Image": {
            "id": "00000000-0000-4000-8000-00000000001a",
            "kind": "gif",
            "lib": "Global"
          }
        },
        "layer_2": null
      },
      "feedback": {
        "audio": null,
        "text": null
      },
      "instructions": {
        "audio": {
          "id": "00000000-0000-4000-8000-0000000000a1",
          "lib": "User"
        },
        "text": "Look closely"
      },
      "stickers": [
        {
          "Text": {
            "hidden": null,
            "hover_animation": null,
            "transform": {
              "origin": [
                0.0,
                0.0,
                0.0
              ],
              "rotation": [
                0.0,
                0.0,
                0.0,
                1.0
              ],
              "scale": [
                1.0,
                1.0,
                1.0
              ],
              "translation": [
                0.0,
                0.0,
                0.0
              ]
            },
            "value": "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}"
          }
        },
        {
          "Text": {
            "hidden": {
              "OnClick": "FadeInTop"
            },
            "hover_animation": "Grow",
            "transform": {
              "origin": [
                0.0,
                0.0,
                0.0
              ],
              "rotation": [
                0.0,
                0.0,
                0.0,
                1.0
              ],
              "scale": [
                1.0,
                1.0,
                1.0
              ],
              "translation": [
                0.0,
                0.0,
                0.0
              ]
            },
            "value": "{\"version\":\"0.1.0\",\"content\":[]}"
          }
        }
      ],
      "theme": "Chalkboard"
    },
    "editor_state": {
      "step": "One",
      "steps_completed": [
        "One"
      ]
    },
    "mode": "Poster",
    "play_settings": {
      "next": "ClickNext"
    }
  }
} satisfies PosterModuleData;

export const storedResourceCover = {
  "content": {
    "base": {
      "backgrounds": {
        "layer_1": {
          "Image": {
            "id": "00000000-0000-4000-8000-00000000001a",
            "kind": "gif",
            "lib": "Global"
          }
        },
        "layer_2": null
      },
      "feedback": {
        "audio": null,
        "text": null
      },
      "instructions": {
        "audio": {
          "id": "00000000-0000-4000-8000-0000000000a1",
          "lib": "User"
        },
        "text": "Look closely"
      },
      "stickers": [
        {
          "Text": {
            "hidden": null,
            "hover_animation": null,
            "transform": {
              "origin": [
                0.0,
                0.0,
                0.0
              ],
              "rotation": [
                0.0,
                0.0,
                0.0,
                1.0
              ],
              "scale": [
                1.0,
                1.0,
                1.0
              ],
              "translation": [
                0.0,
                0.0,
                0.0
              ]
            },
            "value": "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}"
          }
        },
        {
          "Text": {
            "hidden": {
              "OnClick": "FadeInTop"
            },
            "hover_animation": "Grow",
            "transform": {
              "origin": [
                0.0,
                0.0,
                0.0
              ],
              "rotation": [
                0.0,
                0.0,
                0.0,
                1.0
              ],
              "scale": [
                1.0,
                1.0,
                1.0
              ],
              "translation": [
                0.0,
                0.0,
                0.0
              ]
            },
            "value": "{\"version\":\"0.1.0\",\"content\":[]}"
          }
        }
      ],
      "theme": "Chalkboard"
    },
    "editor_state": {
      "step": "One",
      "steps_completed": [
        "One"
      ]
    }
  }
} satisfies ResourceCoverModuleData;

export const storedSayIt = {
  "content": {
    "backgrounds": {
      "layer_1": {
        "Color": null
      },
      "layer_2": {
        "Image": {
          "id": "00000000-0000-4000-8000-00000000001a",
          "kind": "gif",
          "lib": "Global"
        }
      }
    },
    "editor_state": {
      "step": "One",
      "steps_completed": [
        "One"
      ]
    },
    "instructions": {
      "audio": {
        "id": "00000000-0000-4000-8000-0000000000a1",
        "lib": "User"
      },
      "text": "Listen and say it"
    },
    "items": [
      {
        "audio": {
          "id": "00000000-0000-4000-8000-0000000000a1",
          "lib": "User"
        },
        "id": "00000000-0000-4000-8000-0000000005a1",
        "text": "שַׁבָּת שָׁלוֹם",
        "transliteration": "Shabbos sholom"
      },
      {
        "audio": null,
        "id": "00000000-0000-4000-8000-0000000005a2",
        "text": "Good morning",
        "transliteration": ""
      }
    ],
    "not_yet": {
      "audio": {
        "id": "00000000-0000-4000-8000-0000000000a1",
        "lib": "User"
      },
      "text": "Once more"
    },
    "passed": {
      "audio": {
        "id": "00000000-0000-4000-8000-0000000000a1",
        "lib": "User"
      },
      "text": "Yes!"
    },
    "play_settings": {
      "counts_in_score": false,
      "pass_mark": null,
      "tries": 1
    },
    "pronunciation": "Ashkenazi",
    "theme": "Chalkboard",
    "unit": "Sentences"
  }
} satisfies SayItModuleData;

export const storedShoreshWheel = {
  "content": {
    "base": {
      "backgrounds": {
        "layer_1": null,
        "layer_2": null
      },
      "feedback": {
        "audio": null,
        "text": null
      },
      "instructions": {
        "audio": {
          "id": "00000000-0000-4000-8000-0000000000a1",
          "lib": "User"
        },
        "text": "Make each verb"
      },
      "stickers": [
        {
          "Text": {
            "hidden": null,
            "hover_animation": null,
            "transform": {
              "origin": [
                0.0,
                0.0,
                0.0
              ],
              "rotation": [
                0.0,
                0.0,
                0.0,
                1.0
              ],
              "scale": [
                1.0,
                1.0,
                1.0
              ],
              "translation": [
                0.0,
                0.0,
                0.0
              ]
            },
            "value": "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}"
          }
        }
      ],
      "theme": "Chalkboard"
    },
    "binyanim": [
      "Paal",
      "Hifil"
    ],
    "editor_state": {
      "step": "One",
      "steps_completed": [
        "One"
      ]
    },
    "mode": "MakeTheVerb",
    "play_settings": {
      "rounds": 5,
      "show_english": true,
      "tries": null
    },
    "roots": [
      "כתב"
    ],
    "tenses": [
      "Past",
      "ActionNoun"
    ]
  }
} satisfies ShoreshWheelModuleData;

export const storedTappingBoard = {
  "content": {
    "base": {
      "backgrounds": {
        "layer_1": {
          "Image": {
            "id": "00000000-0000-4000-8000-00000000001a",
            "kind": "gif",
            "lib": "Global"
          }
        },
        "layer_2": null
      },
      "feedback": {
        "audio": null,
        "text": null
      },
      "instructions": {
        "audio": {
          "id": "00000000-0000-4000-8000-0000000000a1",
          "lib": "User"
        },
        "text": "Look closely"
      },
      "stickers": [
        {
          "Text": {
            "hidden": null,
            "hover_animation": null,
            "transform": {
              "origin": [
                0.0,
                0.0,
                0.0
              ],
              "rotation": [
                0.0,
                0.0,
                0.0,
                1.0
              ],
              "scale": [
                1.0,
                1.0,
                1.0
              ],
              "translation": [
                0.0,
                0.0,
                0.0
              ]
            },
            "value": "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}"
          }
        },
        {
          "Text": {
            "hidden": {
              "OnClick": "FadeInTop"
            },
            "hover_animation": "Grow",
            "transform": {
              "origin": [
                0.0,
                0.0,
                0.0
              ],
              "rotation": [
                0.0,
                0.0,
                0.0,
                1.0
              ],
              "scale": [
                1.0,
                1.0,
                1.0
              ],
              "translation": [
                0.0,
                0.0,
                0.0
              ]
            },
            "value": "{\"version\":\"0.1.0\",\"content\":[]}"
          }
        }
      ],
      "theme": "Chalkboard"
    },
    "editor_state": {
      "step": "One",
      "steps_completed": [
        "One"
      ]
    },
    "mode": "Words",
    "play_settings": {
      "hint": "None",
      "next": "Continue"
    },
    "traces": [
      {
        "audio": {
          "id": "00000000-0000-4000-8000-0000000000a1",
          "lib": "User"
        },
        "kind": "Correct",
        "shape": {
          "Rect": [
            0.25,
            0.5
          ]
        },
        "text": "door",
        "transform": {
          "origin": [
            0.0,
            0.0,
            0.0
          ],
          "rotation": [
            0.0,
            0.0,
            0.0,
            1.0
          ],
          "scale": [
            1.0,
            1.0,
            1.0
          ],
          "translation": [
            0.0,
            0.0,
            0.0
          ]
        }
      }
    ]
  }
} satisfies TappingBoardModuleData;

export const storedTracing = {
  "content": {
    "base": {
      "backgrounds": {
        "layer_1": {
          "Image": {
            "id": "00000000-0000-4000-8000-00000000001a",
            "kind": "gif",
            "lib": "Global"
          }
        },
        "layer_2": null
      },
      "feedback": {
        "audio": null,
        "text": null
      },
      "instructions": {
        "audio": {
          "id": "00000000-0000-4000-8000-0000000000a1",
          "lib": "User"
        },
        "text": "Look closely"
      },
      "stickers": [
        {
          "Text": {
            "hidden": null,
            "hover_animation": null,
            "transform": {
              "origin": [
                0.0,
                0.0,
                0.0
              ],
              "rotation": [
                0.0,
                0.0,
                0.0,
                1.0
              ],
              "scale": [
                1.0,
                1.0,
                1.0
              ],
              "translation": [
                0.0,
                0.0,
                0.0
              ]
            },
            "value": "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}"
          }
        },
        {
          "Text": {
            "hidden": {
              "OnClick": "FadeInTop"
            },
            "hover_animation": "Grow",
            "transform": {
              "origin": [
                0.0,
                0.0,
                0.0
              ],
              "rotation": [
                0.0,
                0.0,
                0.0,
                1.0
              ],
              "scale": [
                1.0,
                1.0,
                1.0
              ],
              "translation": [
                0.0,
                0.0,
                0.0
              ]
            },
            "value": "{\"version\":\"0.1.0\",\"content\":[]}"
          }
        }
      ],
      "theme": "Chalkboard"
    },
    "editor_state": {
      "step": "One",
      "steps_completed": [
        "One"
      ]
    },
    "items": [
      {
        "audio": {
          "id": "00000000-0000-4000-8000-0000000000a1",
          "lib": "User"
        },
        "guide": {
          "Outline": "M 380 380 L 620 380 L 620 780 L 380 780 Z"
        },
        "id": "00000000-0000-4000-8000-00000000071a",
        "label": "а",
        "lane_width": 120.5,
        "strokes": [
          {
            "path": "M 600 400 C 450 350 350 500 400 700 Q 500 800 600 700"
          },
          {
            "path": "M 600 400 L 600 780"
          }
        ]
      },
      {
        "audio": null,
        "guide": {
          "Image": {
            "id": "00000000-0000-4000-8000-00000000001a",
            "kind": "gif",
            "lib": "Global"
          }
        },
        "id": "00000000-0000-4000-8000-00000000071b",
        "label": "б",
        "lane_width": 160.0,
        "strokes": [
          {
            "path": "M 650 200 L 400 300 L 400 780"
          }
        ]
      }
    ],
    "play_settings": {
      "attempts": {
        "Limited": 3
      },
      "out_of_order": "ContinueLosePoints",
      "passing_score": 85,
      "show_score": false,
      "show_start": false,
      "strictness": "Strict",
      "student_picks_color": false,
      "unlock_cursors": false
    },
    "selection": {
      "Range": {
        "from": "а",
        "to": "б"
      }
    },
    "source": {
      "SharedAlphabet": {
        "case": "Lower",
        "id": "00000000-0000-4000-8000-0000000000ab"
      }
    }
  }
} satisfies TracingModuleData;

export const storedVideo = {
  "content": {
    "base": {
      "backgrounds": {
        "layer_1": {
          "Image": {
            "id": "00000000-0000-4000-8000-00000000001a",
            "kind": "gif",
            "lib": "Global"
          }
        },
        "layer_2": null
      },
      "feedback": {
        "audio": null,
        "text": null
      },
      "instructions": {
        "audio": {
          "id": "00000000-0000-4000-8000-0000000000a1",
          "lib": "User"
        },
        "text": "Look closely"
      },
      "stickers": [
        {
          "Text": {
            "hidden": null,
            "hover_animation": null,
            "transform": {
              "origin": [
                0.0,
                0.0,
                0.0
              ],
              "rotation": [
                0.0,
                0.0,
                0.0,
                1.0
              ],
              "scale": [
                1.0,
                1.0,
                1.0
              ],
              "translation": [
                0.0,
                0.0,
                0.0
              ]
            },
            "value": "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}"
          }
        },
        {
          "Text": {
            "hidden": {
              "OnClick": "FadeInTop"
            },
            "hover_animation": "Grow",
            "transform": {
              "origin": [
                0.0,
                0.0,
                0.0
              ],
              "rotation": [
                0.0,
                0.0,
                0.0,
                1.0
              ],
              "scale": [
                1.0,
                1.0,
                1.0
              ],
              "translation": [
                0.0,
                0.0,
                0.0
              ]
            },
            "value": "{\"version\":\"0.1.0\",\"content\":[]}"
          }
        },
        {
          "Embed": {
            "host": {
              "Youtube": {
                "autoplay": false,
                "captions": false,
                "done_action": null,
                "end_at": null,
                "muted": false,
                "start_at": null,
                "url": "dQw4w9WgXcQ"
              }
            },
            "transform": {
              "origin": [
                0.0,
                0.0,
                0.0
              ],
              "rotation": [
                0.0,
                0.0,
                0.0,
                1.0
              ],
              "scale": [
                1.0,
                1.0,
                1.0
              ],
              "translation": [
                0.0,
                0.0,
                0.0
              ]
            }
          }
        }
      ],
      "theme": "Chalkboard"
    },
    "editor_state": {
      "step": "One",
      "steps_completed": [
        "One"
      ]
    },
    "mode": "Introduction"
  }
} satisfies VideoModuleData;

export const storedWordPuzzles = {
  "content": {
    "base": {
      "backgrounds": {
        "layer_1": null,
        "layer_2": null
      },
      "feedback": {
        "audio": null,
        "text": null
      },
      "instructions": {
        "audio": {
          "id": "00000000-0000-4000-8000-0000000000a1",
          "lib": "User"
        },
        "text": "Solve the Animals crossword"
      },
      "stickers": [
        {
          "Text": {
            "hidden": null,
            "hover_animation": null,
            "transform": {
              "origin": [
                0.0,
                0.0,
                0.0
              ],
              "rotation": [
                0.0,
                0.0,
                0.0,
                1.0
              ],
              "scale": [
                1.0,
                1.0,
                1.0
              ],
              "translation": [
                0.0,
                0.0,
                0.0
              ]
            },
            "value": "{\"version\":\"0.1.0\",\"content\":[{\"children\":[{\"text\":\"Shalom שָׁלוֹם\",\"element\":\"H1\"}]}]}"
          }
        }
      ],
      "theme": "Chalkboard"
    },
    "crossword": {
      "cols": 5,
      "entries": [
        {
          "across": false,
          "col": 0,
          "number": 1,
          "row": 0,
          "word_id": "00000000-0000-4000-8000-0000000000b5"
        },
        {
          "across": false,
          "col": 3,
          "number": 2,
          "row": 1,
          "word_id": "00000000-0000-4000-8000-0000000000b3"
        },
        {
          "across": true,
          "col": 0,
          "number": 3,
          "row": 2,
          "word_id": "00000000-0000-4000-8000-0000000000b1"
        },
        {
          "across": true,
          "col": 1,
          "number": 4,
          "row": 5,
          "word_id": "00000000-0000-4000-8000-0000000000b4"
        }
      ],
      "rows": 6,
      "seed": 42,
      "unplaced": [
        "00000000-0000-4000-8000-0000000000b2"
      ]
    },
    "editor_state": {
      "step": "One",
      "steps_completed": [
        "One"
      ]
    },
    "mode": "Crossword",
    "play_settings": {
      "check_answers": "AsTheyType",
      "crossword_input": "LetterTiles",
      "directions": {
        "across": true,
        "backwards": true,
        "diagonal": true,
        "down": true
      },
      "hints": false,
      "play_word_sound": false,
      "show_score": false,
      "timer": {
        "CountDown": {
          "seconds": 240
        }
      },
      "word_list_shows": "Pictures"
    },
    "topic": {
      "age": "Ages10To13",
      "language": "English",
      "text": "Animals"
    },
    "word_search": {
      "cells": [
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
        "B"
      ],
      "grid_size": {
        "Fixed": 8
      },
      "placements": [
        {
          "col": 7,
          "dir": "Down",
          "row": 0,
          "word_id": "00000000-0000-4000-8000-0000000000b1"
        },
        {
          "col": 0,
          "dir": "Across",
          "row": 0,
          "word_id": "00000000-0000-4000-8000-0000000000b2"
        },
        {
          "col": 0,
          "dir": "DiagonalDown",
          "row": 1,
          "word_id": "00000000-0000-4000-8000-0000000000b3"
        },
        {
          "col": 7,
          "dir": "AcrossBack",
          "row": 7,
          "word_id": "00000000-0000-4000-8000-0000000000b4"
        },
        {
          "col": 0,
          "dir": "DiagonalUp",
          "row": 6,
          "word_id": "00000000-0000-4000-8000-0000000000b5"
        }
      ],
      "seed": 3735928559,
      "size": 8
    },
    "words": [
      {
        "audio": {
          "id": "00000000-0000-4000-8000-0000000000a1",
          "lib": "User"
        },
        "clue": {
          "audio": null,
          "image": null,
          "origin": "Suggested",
          "text": "A big striped cat"
        },
        "id": "00000000-0000-4000-8000-0000000000b1",
        "image": {
          "id": "00000000-0000-4000-8000-00000000001a",
          "kind": "gif",
          "lib": "Global"
        },
        "origin": "Suggested",
        "text": "Tiger"
      },
      {
        "audio": null,
        "clue": {
          "audio": null,
          "image": null,
          "origin": "Suggested",
          "text": "It has a mane"
        },
        "id": "00000000-0000-4000-8000-0000000000b2",
        "image": null,
        "origin": "Suggested",
        "text": "Lion"
      },
      {
        "audio": null,
        "clue": {
          "audio": null,
          "image": null,
          "origin": "Teacher",
          "text": "A striped horse"
        },
        "id": "00000000-0000-4000-8000-0000000000b3",
        "image": null,
        "origin": "Teacher",
        "text": "Zebra"
      },
      {
        "audio": null,
        "clue": {
          "audio": null,
          "image": null,
          "origin": "Teacher",
          "text": "It sleeps all winter"
        },
        "id": "00000000-0000-4000-8000-0000000000b4",
        "image": null,
        "origin": "Teacher",
        "text": "Bear"
      },
      {
        "audio": null,
        "clue": {
          "audio": {
            "id": "00000000-0000-4000-8000-0000000000a1",
            "lib": "User"
          },
          "image": {
            "id": "00000000-0000-4000-8000-00000000001a",
            "kind": "gif",
            "lib": "Global"
          },
          "origin": "Teacher",
          "text": ""
        },
        "id": "00000000-0000-4000-8000-0000000000b5",
        "image": null,
        "origin": "Teacher",
        "text": "Ant"
      }
    ]
  }
} satisfies WordPuzzlesModuleData;

export const studentGivenResponse = {
  "jigs": [
    {
      "code": 1234,
      "id": "00000000-0000-4000-8000-000000000091",
      "instructions": "",
      "instructionsAudio": null,
      "jig": {
        "id": "00000000-0000-4000-8000-000000000001",
        "module": {
          "id": "00000000-0000-4000-8000-000000000002",
          "is_complete": true,
          "kind": "Memory",
          "stable_id": "00000000-0000-4000-8000-000000000004"
        }
      },
      "played": true,
      "title": "Animals"
    }
  ]
} satisfies StudentGivenResponse;

export const studentJigListResponse = {
  "canCreate": true,
  "jigs": [
    {
      "complete": true,
      "familyToken": "00000000-0000-4000-8000-0000000000f1",
      "feedback": [
        {
          "comment": "",
          "createdAt": "2024-05-01T12:30:00Z",
          "id": "00000000-0000-4000-8000-0000000000fb",
          "sticker": "starWork"
        }
      ],
      "id": "00000000-0000-4000-8000-000000000003",
      "kind": "WordPuzzles",
      "state": "approved",
      "title": "My words",
      "updatedAt": "2024-05-01T12:30:00Z"
    }
  ],
  "modules": [
    "Matching",
    "WordPuzzles"
  ]
} satisfies StudentJigListResponse;

export const studentJigPlay = {
  "url": "https://example.org/asset/play/jig/1?is_student=true#pass=token",
  "version": 4
} satisfies StudentJigPlay;

export const studentJigStates = [
  "draft",
  "submitted",
  "approved"
] satisfies Array<StudentJigState>;

export const studentMeResponse = {
  "student": {
    "ageRange": "sevenToNine",
    "character": 2,
    "className": "Kita Alef",
    "id": "00000000-0000-4000-8000-00000000005d",
    "name": "Noa B"
  }
} satisfies StudentMeResponse;

export const textDirection = "rtl" satisfies TextDirection;

export const themeId = "HebrewReading" satisfies ThemeId;

export const tracingAlphabetCreateRequest = {
  "direction": "ltr",
  "glyphs": [
    {
      "case": null,
      "guide": {
        "Image": {
          "id": "00000000-0000-4000-8000-00000000001a",
          "kind": "gif",
          "lib": "User"
        }
      },
      "label": "bird",
      "lane_width": 200.0
    }
  ],
  "has_case": false,
  "name": "Zoo",
  "source": "Pictures"
} satisfies TracingAlphabetCreateRequest;

export const tracingAlphabetListResponse = {
  "alphabets": [
    {
      "can_edit": false,
      "created_by": "00000000-0000-4000-8000-00000000000e",
      "direction": "rtl",
      "glyph_count": 27,
      "has_case": false,
      "hidden": true,
      "id": "00000000-0000-4000-8000-0000000000ab",
      "name": "Yiddish",
      "ready_count": 25
    }
  ]
} satisfies TracingAlphabetListResponse;

export const tracingAlphabetResponse = {
  "alphabet": {
    "created_at": "2024-05-01T12:30:00Z",
    "created_by": "00000000-0000-4000-8000-00000000000e",
    "direction": "ltr",
    "glyphs": [
      {
        "case": "Upper",
        "guide": {
          "Outline": "M 500 100 L 200 780 L 800 780 Z"
        },
        "label": "А",
        "lane_width": 120.5,
        "order": 0,
        "strokes": [
          {
            "path": "M 500 100 L 200 780"
          }
        ]
      },
      {
        "case": null,
        "guide": {
          "Image": {
            "id": "00000000-0000-4000-8000-00000000001a",
            "kind": "gif",
            "lib": "User"
          }
        },
        "label": "bird",
        "lane_width": 160.0,
        "order": 1,
        "strokes": []
      }
    ],
    "has_case": true,
    "hidden": false,
    "id": "00000000-0000-4000-8000-0000000000ab",
    "name": "Russian",
    "source": "Font",
    "updated_at": "2024-05-01T12:30:00Z"
  },
  "can_edit": true
} satisfies TracingAlphabetResponse;

export const tracingAttempts = [
  "Unlimited",
  {
    "Limited": 1
  }
] satisfies Array<Attempts>;

export const tracingGlyphUpdateRequest = {
  "lane_width": 90.5,
  "strokes": [
    {
      "path": "M 500 100 L 200 780"
    },
    {
      "path": "M 500 100 L 800 780"
    }
  ]
} satisfies TracingGlyphUpdateRequest;

export const tracingItemSources = [
  {
    "BuiltIn": {
      "case": "Upper",
      "set": "HebrewCursive"
    }
  },
  "Upload"
] satisfies Array<ItemSource>;

export const tracingSelections = [
  "One",
  "Pick"
] satisfies Array<Selection>;

export const triStateOptionOptionAbsent = {} satisfies PatchProfileRequest;

export const triStateOptionOptionNull = {
  "organization": null,
  "profile_image": null
} satisfies PatchProfileRequest;

export const triStateOptionOptionValue = {
  "organization": "Hillel",
  "profile_image": "00000000-0000-4000-8000-00000000001b"
} satisfies PatchProfileRequest;

export const triStateUpdateAbsent = {} satisfies UpdateSchoolAccountRequest;

export const triStateUpdateNull = {
  "description": null,
  "profile_image": null
} satisfies UpdateSchoolAccountRequest;

export const triStateUpdateValue = {
  "description": "A school",
  "email": "office@example.org",
  "profile_image": "00000000-0000-4000-8000-00000000001b"
} satisfies UpdateSchoolAccountRequest;

export const untaggedAccountUnauthorized = null satisfies AccountIfAuthorized;

export const untaggedGoogleAddressOther = "colloquial_area" satisfies GoogleAddressType;

export const untaggedVerifyResetEmailResend = {
  "pasetoToken": "tok"
} satisfies VerifyResetEmailRequest;

export const untaggedVerifyResetEmailVerify = {
  "forceLogout": true,
  "pasetoToken": "tok"
} satisfies VerifyResetEmailRequest;

export const updateSubscriptionRecordKeep = {
  "stripe_subscription_id": "sub_123",
  "subscription_plan_id": null
} satisfies UpdateSubscriptionRecord;

export const userColorResponse = {
  "colors": [
    {
      "a": 255,
      "b": 3,
      "g": 2,
      "r": 1
    }
  ]
} satisfies UserColorResponse;

export const userColorValueRequest = {
  "color": {
    "a": 255,
    "b": 3,
    "g": 2,
    "r": 1
  }
} satisfies UserColorValueRequest;

export const userOrMeMe = "me" satisfies UserOrMe;

export const userOrMeUser = "00000000-0000-4000-8000-00000000000e" satisfies UserOrMe;

export const userProfile = {
  "badge": "masterTeacher",
  "bio": "",
  "bio_public": false,
  "course_count": 0,
  "created_at": "2024-05-01T12:30:00Z",
  "daily_jig_play_count": 3,
  "email": "t@example.org",
  "family_name": "Acher",
  "given_name": "Te",
  "id": "00000000-0000-4000-8000-00000000000e",
  "is_oauth": false,
  "jig_count": 4294967303,
  "language_app": "en",
  "language_emails": "en",
  "languages_spoken": [
    "en",
    "he"
  ],
  "languages_spoken_public": false,
  "location": {
    "input": "Jerusalem"
  },
  "location_public": false,
  "opt_into_edu_resources": true,
  "organization": "Hillel",
  "organization_public": false,
  "over_18": true,
  "persona_public": false,
  "playlist_count": 0,
  "profile_image": null,
  "resource_count": 0,
  "scopes": [
    "ManageSelfAsset"
  ],
  "timezone": "Asia/Jerusalem",
  "total_asset_count": 4294967303,
  "total_jig_count": 4294967303,
  "username": "teacher"
} satisfies UserProfile;

export const userProfileExport = {
  "affiliations": "",
  "age_ranges": "",
  "blocked": false,
  "city": null,
  "country": null,
  "created_at": "2024-05-01T12:30:00Z",
  "email": "t@example.org",
  "family_name": "Acher",
  "given_name": "Te",
  "id": "00000000-0000-4000-8000-00000000000e",
  "language_app": "en",
  "language_emails": "en",
  "languages_spoken": "\"en\", \"he\"",
  "last_action": null,
  "last_login": null,
  "liked_jig_count": 1,
  "opt_into_edu_resources": true,
  "organization": null,
  "persona": "",
  "profile_image": null,
  "published_jigs_count": 2,
  "state": null,
  "subjects": "",
  "updated_at": null,
  "username": "teacher"
} satisfies UserProfileExport;

export const wordPuzzlesGridSizes = [
  "Auto",
  {
    "Fixed": 12
  }
] satisfies Array<GridSize>;

export const wordPuzzlesSuggestCluesRequest = {
  "age": "Ages10To13",
  "language": "English",
  "topic": "Animals",
  "words": [
    "Tiger"
  ]
} satisfies SuggestCluesRequest;

export const wordPuzzlesSuggestCluesResponse = {
  "clues": [
    {
      "clue": "A big striped cat",
      "word": "Tiger"
    }
  ]
} satisfies SuggestCluesResponse;

export const wordPuzzlesSuggestWordsRequest = {
  "age": "Ages4To6",
  "count": 5,
  "exclude": [
    "אסתר"
  ],
  "language": "Hebrew",
  "topic": "Purim"
} satisfies SuggestWordsRequest;

export const wordPuzzlesSuggestWordsResponse = {
  "words": [
    "מרדכי",
    "המן"
  ]
} satisfies SuggestWordsResponse;

export const wordPuzzlesTimers = [
  "Off",
  "CountUp",
  {
    "CountDown": {
      "seconds": 60
    }
  }
] satisfies Array<Timer>;
