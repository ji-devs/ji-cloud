//! "Scan my card": reads a card's QR code with the camera. Nothing leaves the device.

use std::{cell::RefCell, rc::Rc};

use dominator::{clone, events, html, Dom};
use futures_signals::signal::Mutable;
use gloo_timers::future::TimeoutFuture;
use utils::{events::Cancel, unwrap::UnwrapJiExt};
use wasm_bindgen::{JsCast, JsValue};
use wasm_bindgen_futures::{spawn_local, JsFuture};
use web_sys::{
    CanvasRenderingContext2d, HtmlCanvasElement, HtmlDialogElement, HtmlVideoElement, MediaStream,
    MediaStreamConstraints, MediaStreamTrack,
};

use super::{aloud::said, dom::icon};

/// Pictures are read at about this width: enough for a card held at arm's length
const WIDTH: f64 = 640.0;

pub enum Scanned {
    /// The secret in a student's card
    Card(String),
    /// A class's own QR code
    Code(i32),
}

impl Scanned {
    fn parse(text: &str) -> Option<Self> {
        if let Some((_, token)) = text.split_once("/kids#card=") {
            return Some(Self::Card(token.to_owned()));
        }
        let (_, code) = text.split_once("/kids/")?;
        (code.len() == 6)
            .then(|| code.parse().ok())
            .flatten()
            .map(Self::Code)
    }
}

pub struct Scanner {
    message: Mutable<&'static str>,
    stream: RefCell<Option<MediaStream>>,
    found: Box<dyn Fn(Scanned)>,
}

impl Drop for Scanner {
    fn drop(&mut self) {
        if let Some(stream) = self.stream.take() {
            for track in stream.get_tracks() {
                track.unchecked_into::<MediaStreamTrack>().stop();
            }
        }
    }
}

impl Scanner {
    pub fn new(found: impl Fn(Scanned) + 'static) -> Rc<Self> {
        Rc::new(Self {
            message: Mutable::new("Hold the square on your card in front of the camera."),
            stream: Default::default(),
            found: Box::new(found),
        })
    }

    async fn open_camera() -> Result<MediaStream, JsValue> {
        let facing = js_sys::Object::new();
        // On a tablet or phone, the camera on the back. Elsewhere, whichever there is.
        js_sys::Reflect::set(&facing, &"facingMode".into(), &"environment".into())?;
        let constraints = MediaStreamConstraints::new();
        constraints.set_video(&facing);
        let devices = web_sys::window().unwrap_ji().navigator().media_devices()?;
        JsFuture::from(devices.get_user_media_with_constraints(&constraints)?)
            .await?
            .dyn_into()
    }

    /// Stops when the scanner is closed, because that drops it.
    fn watch(self: &Rc<Self>, video: HtmlVideoElement) {
        let scanner = Rc::downgrade(self);
        spawn_local(async move {
            let stream = match Self::open_camera().await {
                Ok(stream) => stream,
                Err(_) => {
                    if let Some(scanner) = scanner.upgrade() {
                        scanner.message.set(
                            "The camera isn’t available here. Close this and type your code instead.",
                        );
                    }
                    return;
                }
            };
            video.set_src_object(Some(&stream));
            match scanner.upgrade() {
                Some(scanner) => *scanner.stream.borrow_mut() = Some(stream),
                None => {
                    // Closed while the browser was asking for permission
                    drop(Scanner {
                        message: Mutable::new(""),
                        stream: RefCell::new(Some(stream)),
                        found: Box::new(|_| {}),
                    });
                    return;
                }
            }
            if let Ok(playing) = video.play() {
                let _ = JsFuture::from(playing).await;
            }

            let canvas: HtmlCanvasElement = web_sys::window()
                .and_then(|window| window.document())
                .unwrap_ji()
                .create_element("canvas")
                .unwrap_ji()
                .unchecked_into();
            loop {
                TimeoutFuture::new(200).await;
                let Some(scanner) = scanner.upgrade() else {
                    return;
                };
                let Some(text) = read(&video, &canvas) else {
                    continue;
                };
                match Scanned::parse(&text) {
                    Some(found) => return (scanner.found)(found),
                    None => scanner
                        .message
                        .set("That isn’t a KidZone card. Try the square on your card."),
                }
            }
        });
    }

    pub fn render(self: &Rc<Self>, close: impl Fn() + Clone + 'static) -> Dom {
        let scanner = self;
        html!("dialog" => HtmlDialogElement, {
            .class("scanner")
            .attr("aria-label", "Scan my card")
            .after_inserted(|dialog| {
                let _ = dialog.show_modal();
            })
            .event(clone!(close => move |_: Cancel| close()))
            .child(said(html!("h2", {
                .text("Scan my card")
            }), || "Hold your card in front of the camera.".to_owned()))
            .child(html!("p", {
                .attr("role", "status")
                .text_signal(scanner.message.signal())
            }))
            .child(html!("video" => HtmlVideoElement, {
                .attr("playsinline", "")
                .attr("aria-hidden", "true")
                .prop("muted", true)
                .after_inserted(clone!(scanner => move |video| scanner.watch(video)))
            }))
            .child(html!("button", {
                .class("button")
                .attr("type", "button")
                .child(icon("fa-regular fa-xmark"))
                .text("Close")
                .event(move |_: events::Click| close())
            }))
        })
    }
}

/// The text of a QR code in the video's current picture.
fn read(video: &HtmlVideoElement, canvas: &HtmlCanvasElement) -> Option<String> {
    let (width, height) = (video.video_width() as f64, video.video_height() as f64);
    if width == 0.0 || height == 0.0 {
        return None;
    }
    let scale = (WIDTH / width).min(1.0);
    let (width, height) = ((width * scale) as u32, (height * scale) as u32);
    canvas.set_width(width);
    canvas.set_height(height);
    let context: CanvasRenderingContext2d = canvas.get_context("2d").ok()??.dyn_into().ok()?;
    context
        .draw_image_with_html_video_element_and_dw_and_dh(
            video,
            0.0,
            0.0,
            width.into(),
            height.into(),
        )
        .ok()?;
    let pixels = context
        .get_image_data(0.0, 0.0, width.into(), height.into())
        .ok()?
        .data();
    let width = width as usize;
    let mut image = rqrr::PreparedImage::prepare_from_greyscale(width, height as usize, |x, y| {
        let at = (y * width + x) * 4;
        let sum: u16 = pixels[at..at + 3].iter().map(|part| u16::from(*part)).sum();
        (sum / 3) as u8
    });
    image
        .detect_grids()
        .into_iter()
        .find_map(|grid| grid.decode().ok())
        .map(|(_, text)| text)
}
