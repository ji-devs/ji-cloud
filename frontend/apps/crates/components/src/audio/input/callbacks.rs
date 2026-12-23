use shared::domain::module::body::Audio;
use utils::toasts;

pub struct AudioInputCallbacks {
    pub on_add: Option<Box<dyn Fn(Audio)>>,
    pub on_delete: Option<Box<dyn Fn()>>,
    /// Shows why the microphone can't be used. A toast, unless something covers those.
    pub on_no_microphone: Box<dyn Fn(&'static str)>,
}

impl AudioInputCallbacks {
    pub fn new(
        on_add: Option<impl Fn(Audio) + 'static>,
        on_delete: Option<impl Fn() + 'static>,
    ) -> Self {
        Self {
            on_add: on_add.map(|f| Box::new(f) as _),
            on_delete: on_delete.map(|f| Box::new(f) as _),
            on_no_microphone: Box::new(toasts::error),
        }
    }

    pub fn on_no_microphone(self, show: impl Fn(&'static str) + 'static) -> Self {
        Self {
            on_no_microphone: Box::new(show),
            ..self
        }
    }
}
