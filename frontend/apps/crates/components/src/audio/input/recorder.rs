use std::cell::Cell;

use serde::{Deserialize, Serialize};
use utils::{init::settings::SETTINGS, unwrap::UnwrapJiExt};
use wasm_bindgen::prelude::*;
use web_sys::File;

#[derive(Serialize, Deserialize)]
struct RecorderConfig {
    #[serde(rename = "wasmURL")]
    pub wasm_url: String,
}

#[wasm_bindgen(module = "vmsg")]
extern "C" {
    #[wasm_bindgen(js_name = "Recorder")]
    type Recorder;

    #[wasm_bindgen(constructor)]
    fn new(config: &JsValue) -> Recorder;

    #[wasm_bindgen(method, catch)]
    async fn initAudio(this: &Recorder) -> Result<JsValue, JsValue>;

    #[wasm_bindgen(method, catch)]
    async fn initWorker(this: &Recorder) -> Result<JsValue, JsValue>;

    #[wasm_bindgen(method, catch)]
    fn startRecording(this: &Recorder) -> Result<(), JsValue>;

    #[wasm_bindgen(method, catch)]
    async fn stopRecording(this: &Recorder) -> Result<JsValue, JsValue>;

    #[wasm_bindgen(method, catch)]
    fn close(this: &Recorder) -> Result<(), JsValue>;
}

pub struct AudioRecorder {
    vmsg: Recorder,
    /// Whoever was recording has left
    closed: Cell<bool>,
}

impl Default for AudioRecorder {
    fn default() -> Self {
        Self::new()
    }
}

impl AudioRecorder {
    pub fn new() -> Self {
        let config = RecorderConfig {
            wasm_url: SETTINGS
                .get()
                .unwrap_ji()
                .remote_target
                .static_url("vmsg.wasm"),
        };
        let config = serde_wasm_bindgen::to_value(&config).unwrap_ji();
        Self {
            vmsg: Recorder::new(&config),
            closed: Cell::new(false),
        }
    }

    /// Fails when there's no microphone or the person doesn't allow it.
    pub async fn start(&self) -> Result<(), JsValue> {
        self.vmsg.initAudio().await?;
        self.vmsg.initWorker().await?;
        // They may have left while the browser was still asking them about the microphone
        if self.closed.get() {
            self.close();
            return Err(JsValue::from_str("closed"));
        }
        self.vmsg.startRecording()
    }

    pub async fn stop(&self) -> Result<File, JsValue> {
        self.vmsg.stopRecording().await.map(Into::into)
    }

    /// Lets go of the microphone for good, also while recording.
    pub fn close(&self) {
        self.closed.set(true);
        // Fails when it was already let go of
        let _ = self.vmsg.close();
    }
}
