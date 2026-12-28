use crate::domain::{
    html_package::HtmlPackageId,
    module::{
        body::{Body, BodyConvert, BodyExt, ModuleAssist, StepExt, ThemeId},
        ModuleKind,
    },
};
use serde::{Deserialize, Serialize};
use std::collections::HashSet;

/// The body for [`HtmlPackage`](crate::domain::module::ModuleKind::HtmlPackage) modules, which
/// people know as Custom Activity.
#[derive(Clone, Serialize, Deserialize, Debug, Default)]
#[cfg_attr(
    feature = "ts",
    derive(ts_rs::TS),
    ts(rename = "HtmlPackageModuleData")
)]
pub struct ModuleData {
    /// The content
    pub content: Option<Content>,
}

impl BodyExt<(), Step> for ModuleData {
    fn as_body(&self) -> Body {
        Body::HtmlPackage(self.clone())
    }

    fn is_complete(&self) -> bool {
        self.content
            .as_ref()
            .map_or(false, |content| content.package.is_some())
    }

    fn kind() -> ModuleKind {
        ModuleKind::HtmlPackage
    }

    fn new_with_mode_and_theme(_mode: (), theme: ThemeId) -> Self {
        ModuleData {
            content: Some(Content {
                theme,
                ..Default::default()
            }),
        }
    }

    fn mode(&self) -> Option<()> {
        None
    }

    fn requires_choose_mode(&self) -> bool {
        false
    }

    fn set_editor_state_step(&mut self, step: Step) {
        if let Some(content) = self.content.as_mut() {
            content.editor_state.step = step;
        }
    }
    fn set_editor_state_steps_completed(&mut self, steps_completed: HashSet<Step>) {
        if let Some(content) = self.content.as_mut() {
            content.editor_state.steps_completed = steps_completed;
        }
    }

    fn get_editor_state_step(&self) -> Option<Step> {
        self.content
            .as_ref()
            .map(|content| content.editor_state.step)
    }

    fn get_editor_state_steps_completed(&self) -> Option<HashSet<Step>> {
        self.content
            .as_ref()
            .map(|content| content.editor_state.steps_completed.clone())
    }

    fn set_theme(&mut self, theme_id: ThemeId) {
        if let Some(content) = self.content.as_mut() {
            content.theme = theme_id;
        }
    }

    fn get_theme(&self) -> Option<ThemeId> {
        self.content.as_ref().map(|content| content.theme)
    }
}

impl BodyConvert for ModuleData {}

impl TryFrom<Body> for ModuleData {
    type Error = &'static str;

    fn try_from(body: Body) -> Result<Self, Self::Error> {
        match body {
            Body::HtmlPackage(data) => Ok(data),
            _ => Err("cannot convert body to custom activity!"),
        }
    }
}

/// The content of a Custom Activity.
#[derive(Default, Clone, Serialize, Deserialize, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS), ts(rename = "HtmlPackageContent"))]
pub struct Content {
    /// The editor state
    pub editor_state: EditorState,
    /// The theme, for what Jigzi shows around the package
    pub theme: ThemeId,
    /// What students are told before they start
    pub instructions: ModuleAssist,
    /// What plays: only ever a package that passed its check
    pub package: Option<HtmlPackageRef>,
    /// The latest upload, until its check has an answer and the teacher has seen it
    pub upload: Option<HtmlPackageId>,
}

/// A package that passed its check.
#[derive(Clone, Serialize, Deserialize, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct HtmlPackageRef {
    /// The package. It never changes: another folder is another package.
    pub id: HtmlPackageId,
    /// The folder's name
    pub name: String,
}

/// Editor state
#[derive(Default, Clone, Serialize, Deserialize, Debug)]
#[cfg_attr(
    feature = "ts",
    derive(ts_rs::TS),
    ts(rename = "HtmlPackageEditorState")
)]
pub struct EditorState {
    /// the current step
    pub step: Step,

    /// the completed steps
    pub steps_completed: HashSet<Step>,
}

/// The Steps
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS), ts(rename = "HtmlPackageStep"))]
pub enum Step {
    /// Step 1
    #[default]
    One,
    /// Step 2
    Two,
    /// Step 3
    Three,
}

impl StepExt for Step {
    fn next(&self) -> Option<Self> {
        match self {
            Self::One => Some(Self::Two),
            Self::Two => Some(Self::Three),
            Self::Three => None,
        }
    }

    fn as_number(&self) -> usize {
        match self {
            Self::One => 1,
            Self::Two => 2,
            Self::Three => 3,
        }
    }

    fn label(&self) -> &'static str {
        match self {
            Self::One => "Upload",
            Self::Two => "Settings",
            Self::Three => "Preview",
        }
    }

    fn get_list() -> Vec<Self> {
        vec![Self::One, Self::Two, Self::Three]
    }
    fn get_preview() -> Self {
        Self::Three
    }
}
