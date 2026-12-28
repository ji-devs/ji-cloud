// The texts of the Find the Answer editor's sidebar.
//
// Owns: entry/module/find-answer/edit/src/strings.rs, and the texts written inside base/sidebar/step_3/dom.rs.
// Consumers: base/sidebar/step-3. Cases: base/sidebar/step-3/*.test.tsx.

export const STR_LABEL = "Written question (optional)";
export const STR_PLACEHOLDER = "Type your question";

export const STR_QUESTION = "Question";
export const STR_QUESTION_BOX = "Your question box";
export const STR_ADD_QUESTION = "Add a question";
export const STR_NO_QUESTIONS = "Oops! Please add questions before moving on to the next step.";
export const STR_NO_ANSWERS = "Oops! Please define your answers before moving to the next step.";
export const STR_TRACE_ANSWERS = "Trace all correct answers";

export const STR_RENAME = "Rename question";
export const STR_DELETE = "Delete question";
export const STR_DELETE_TITLE = "Warning";
export const STR_DELETE_CONTENT = "Are you sure you want to delete this question?";
export const STR_DELETE_CANCEL = "Don't delete";
export const STR_DELETE_CONFIRM = "Yes, delete";

export const STR_ADVANCED = "Advanced feedback";
export const STR_APPLY_TO = "Apply to";
export const STR_SELECTED = "Selected";

export interface FeedbackTexts {
  /** The first choice of "Apply to". */
  readonly all: string;
  readonly allHint: string;
  readonly allExample: string;
  readonly selectedHint: string;
  readonly selectedExample: string;
  /** Shown while no area of the tab's kind is selected. */
  readonly noSelection: string;
}

export const STR_CORRECT: FeedbackTexts = {
  all: "All correct",
  allHint: "Feedback for ALL correct answers.",
  allExample: '"Well done! You found red."',
  selectedHint: "Feedback for specific correct answers.",
  selectedExample: '"This is a red balloon."',
  noSelection: "Select a trace to add feedback",
};

export const STR_INCORRECT: FeedbackTexts = {
  // Legacy behavior: base/sidebar/step_3/dom.rs:387,393 (PB-Q-find-answer-17): it ends with a space.
  all: "All incorrect ",
  allHint: "Feedback for ALL incorrect answers.",
  allExample: '"Try again! Where\'s red?"',
  selectedHint: "Feedback for specific incorrect answers.",
  selectedExample: '"Oops! This is blue."',
  noSelection: "Trace an incorrect area to add specific feedback",
};
