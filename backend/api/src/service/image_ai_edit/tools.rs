//! The assistant's tools (one per Recraft operation) and its system prompt.

use serde_json::{json, Value};

use crate::service::recraft::{RecraftOp, MAX_N};

/// Most Recraft calls in one turn; later calls get `is_error` "call limit reached"
pub const MAX_RECRAFT_CALLS_PER_TURN: usize = 4;
/// Longest Recraft prompt, in characters (V3)
pub const MAX_PROMPT_CHARS: usize = 1000;
/// Most pixels outpaint may add on one side
pub const MAX_EXPAND: u64 = 2048;
/// Results when the admin doesn't say
pub const DEFAULT_N: u8 = 2;

/// The system prompt.
pub const SYSTEM_PROMPT: &str = "\
You are the image assistant in the admin tools of Jigzi, a Jewish-education platform for children. \
An admin is editing a COPY of an image from the image library; the original is never changed. \
You change the copy by calling Recraft image tools. Every result is added as a new variation \
(v1, v2, …) and the first result of each call becomes the current variation.

How to work:
- Prefer the smallest change that does what was asked. Use the painted area (mask) when one is attached and the request is about part of the image.
- If the request is ambiguous, ask one short clarifying question instead of calling a tool.
- Default to n = 2 results unless the admin asks for a different number. Erase, remove background and the upscales always make one.
- Never generate an image from scratch: every tool starts from an existing variation. By default that's the base variation shown to you; pass `variation` (e.g. \"v1\" or \"Source\") to start from another live one, for example when the admin says \"go back to v1\".
- Calls in one reply are alternatives from the same starting point. To build on a result (for example to clean up the v3 you just made), pass its label as `variation`.
- image_to_image redraws the whole picture and drops transparency. If the base is transparent (a sticker) and the admin wants to keep that, follow it with remove_background, passing the result's label as `variation`.
- inpaint and erase_region need a painted area. If none is attached, ask the admin to paint the area first.
- Keep everything suitable for children.
- Reply briefly in plain words: what you did and what to look at, or your question. Don't repeat costs; they're shown separately.";

fn variation_property() -> Value {
    json!({
        "type": "string",
        "description": "The variation to start from, e.g. \"Source\", \"v1\", \"v2\". Defaults to the base variation."
    })
}

fn n_property() -> Value {
    json!({
        "type": "integer",
        "minimum": 1,
        "maximum": MAX_N,
        "description": "How many results to make (default 2)."
    })
}

fn prompt_property(description: &str) -> Value {
    json!({ "type": "string", "maxLength": MAX_PROMPT_CHARS, "description": description })
}

/// The tool definitions sent with every request.
#[must_use]
pub fn definitions() -> Vec<Value> {
    vec![
        json!({
            "name": "image_to_image",
            "description": "Redraw the whole picture following a prompt, keeping its composition. Use for style changes (\"watercolor\", \"cartoon\") or turning the subject into something else. strength 0.2-0.4 keeps it close, 0.5-0.7 changes it a lot. Drops transparency. $0.04 per result.",
            "input_schema": {
                "type": "object",
                "properties": {
                    "prompt": prompt_property("A description of the whole desired result."),
                    "strength": { "type": "number", "minimum": 0, "maximum": 1, "description": "How much to change it: 0 keeps it almost the same, 1 changes it most." },
                    "n": n_property(),
                    "variation": variation_property()
                },
                "required": ["prompt", "strength"]
            }
        }),
        json!({
            "name": "inpaint",
            "description": "Redraw only the painted area following a prompt; everything else stays exactly as it is. Needs a painted area. $0.04 per result.",
            "input_schema": {
                "type": "object",
                "properties": {
                    "prompt": prompt_property("What to draw in the painted area."),
                    "n": n_property(),
                    "variation": variation_property()
                },
                "required": ["prompt"]
            }
        }),
        json!({
            "name": "erase_region",
            "description": "Remove whatever is in the painted area and fill it in from its surroundings. Needs a painted area. One result. $0.002.",
            "input_schema": {
                "type": "object",
                "properties": { "variation": variation_property() }
            }
        }),
        json!({
            "name": "replace_background",
            "description": "Keep the main subject and draw a new background from a prompt. $0.04 per result.",
            "input_schema": {
                "type": "object",
                "properties": {
                    "prompt": prompt_property("The new background."),
                    "n": n_property(),
                    "variation": variation_property()
                },
                "required": ["prompt"]
            }
        }),
        json!({
            "name": "remove_background",
            "description": "Make the background transparent, keeping the main subject (e.g. to make a sticker). One result. $0.01.",
            "input_schema": {
                "type": "object",
                "properties": { "variation": variation_property() }
            }
        }),
        json!({
            "name": "outpaint",
            "description": "Extend the canvas by adding pixels on some sides and fill the new area from a prompt. The result must stay within 4096 px per side and about 4 megapixels. $0.04 per result.",
            "input_schema": {
                "type": "object",
                "properties": {
                    "prompt": prompt_property("What the whole extended picture should show."),
                    "left": { "type": "integer", "minimum": 0, "maximum": MAX_EXPAND },
                    "right": { "type": "integer", "minimum": 0, "maximum": MAX_EXPAND },
                    "top": { "type": "integer", "minimum": 0, "maximum": MAX_EXPAND },
                    "bottom": { "type": "integer", "minimum": 0, "maximum": MAX_EXPAND },
                    "n": n_property(),
                    "variation": variation_property()
                },
                "required": ["prompt"]
            }
        }),
        json!({
            "name": "crisp_upscale",
            "description": "Sharpen and enlarge the picture without changing its content (results are kept at most about 4 megapixels). Only for pictures up to about 1 megapixel. One result. $0.004.",
            "input_schema": {
                "type": "object",
                "properties": { "variation": variation_property() }
            }
        }),
        json!({
            "name": "creative_upscale",
            "description": "Enlarge the picture and redraw fine details. EXPENSIVE: $0.25 per call; use only when the admin asks for it by name or explicitly wants a creative/detailed upscale. Only for pictures up to about 1 megapixel. One result.",
            "input_schema": {
                "type": "object",
                "properties": { "variation": variation_property() }
            }
        }),
    ]
}

/// A tool call, read and checked.
#[derive(Debug, Clone, PartialEq)]
pub struct ToolCall {
    /// The operation
    pub op: RecraftOp,
    /// The variation label to start from, when given
    pub variation: Option<String>,
}

fn prompt(input: &Value) -> Result<String, String> {
    let prompt = input["prompt"]
        .as_str()
        .unwrap_or_default()
        .trim()
        .to_owned();
    if prompt.is_empty() {
        return Err("`prompt` is required".to_owned());
    }
    if prompt.chars().count() > MAX_PROMPT_CHARS {
        return Err(format!("`prompt` is over {MAX_PROMPT_CHARS} characters"));
    }
    Ok(prompt)
}

fn n(input: &Value) -> Result<u8, String> {
    match &input["n"] {
        Value::Null => Ok(DEFAULT_N),
        value => value
            .as_u64()
            .filter(|n| (1..=u64::from(MAX_N)).contains(n))
            .map(|n| n as u8)
            .ok_or_else(|| format!("`n` must be 1 to {MAX_N}")),
    }
}

fn expand(input: &Value, side: &str) -> Result<u32, String> {
    match &input[side] {
        Value::Null => Ok(0),
        value => value
            .as_u64()
            .filter(|v| *v <= MAX_EXPAND)
            .map(|v| v as u32)
            .ok_or_else(|| format!("`{side}` must be 0 to {MAX_EXPAND}")),
    }
}

/// Read a tool call's input. `Err` is the message sent back with `is_error`.
pub fn parse(name: &str, input: &Value) -> Result<ToolCall, String> {
    let op = match name {
        "image_to_image" => {
            let strength = input["strength"]
                .as_f64()
                .filter(|s| (0.0..=1.0).contains(s))
                .ok_or("`strength` must be a number from 0 to 1")?;
            RecraftOp::ImageToImage {
                prompt: prompt(input)?,
                strength,
                n: n(input)?,
            }
        }
        "inpaint" => RecraftOp::Inpaint {
            prompt: prompt(input)?,
            n: n(input)?,
        },
        "erase_region" => RecraftOp::EraseRegion,
        "replace_background" => RecraftOp::ReplaceBackground {
            prompt: prompt(input)?,
            n: n(input)?,
        },
        "remove_background" => RecraftOp::RemoveBackground,
        "outpaint" => {
            let (left, right, top, bottom) = (
                expand(input, "left")?,
                expand(input, "right")?,
                expand(input, "top")?,
                expand(input, "bottom")?,
            );
            if left + right + top + bottom == 0 {
                return Err("give at least one of `left`, `right`, `top`, `bottom`".to_owned());
            }
            RecraftOp::Outpaint {
                prompt: prompt(input)?,
                n: n(input)?,
                left,
                right,
                top,
                bottom,
            }
        }
        "crisp_upscale" => RecraftOp::CrispUpscale,
        "creative_upscale" => RecraftOp::CreativeUpscale,
        other => return Err(format!("there is no tool called {other}")),
    };
    let variation = input["variation"]
        .as_str()
        .map(str::trim)
        .filter(|label| !label.is_empty())
        .map(str::to_owned);
    Ok(ToolCall { op, variation })
}

/// The parameters worth showing in a call's summary line, e.g. "strength 0.45"
#[must_use]
pub fn param_summary(op: &RecraftOp) -> Option<String> {
    match op {
        RecraftOp::ImageToImage { strength, .. } => Some(format!("strength {strength:.2}")),
        RecraftOp::Outpaint {
            left,
            right,
            top,
            bottom,
            ..
        } => {
            let sides: Vec<String> = [
                ("left", left),
                ("right", right),
                ("top", top),
                ("bottom", bottom),
            ]
            .iter()
            .filter(|(_, px)| **px > 0)
            .map(|(side, px)| format!("{side} +{px}px"))
            .collect();
            Some(sides.join(", "))
        }
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_and_checks_inputs() {
        let call = parse(
            "image_to_image",
            &json!({"prompt": " a beach ball ", "strength": 0.45, "variation": "v1"}),
        )
        .unwrap();
        assert_eq!(call.variation.as_deref(), Some("v1"));
        assert_eq!(
            call.op,
            RecraftOp::ImageToImage {
                prompt: "a beach ball".into(),
                strength: 0.45,
                n: 2
            }
        );
        assert!(parse("image_to_image", &json!({"prompt": "x"})).is_err());
        assert!(parse("image_to_image", &json!({"prompt": "x", "strength": 2})).is_err());
        assert!(parse("inpaint", &json!({"prompt": ""})).is_err());
        assert!(parse("inpaint", &json!({"prompt": "x", "n": 9})).is_err());
        assert_eq!(
            parse("erase_region", &json!({})).unwrap().op,
            RecraftOp::EraseRegion
        );
        assert!(parse("outpaint", &json!({"prompt": "x"})).is_err());
        assert!(parse("outpaint", &json!({"prompt": "x", "left": 64})).is_ok());
        assert!(parse("generate", &json!({})).is_err());
        assert_eq!(definitions().len(), 8);
        let names: Vec<_> = definitions()
            .iter()
            .map(|t| t["name"].as_str().unwrap().to_owned())
            .collect();
        assert!(!names
            .iter()
            .any(|n| n.contains("vector") || n.contains("generate")));
    }
}
