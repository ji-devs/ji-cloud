//! A picture an image service (Recraft, Gemini) sent back, as the PNG we store.

/// A result's PNG, with what its header says.
#[derive(Clone, Debug)]
pub struct GeneratedImage {
    /// The PNG
    pub png: Vec<u8>,
    /// Width in pixels
    pub width: u32,
    /// Height in pixels
    pub height: u32,
    /// Whether the PNG has an alpha channel
    pub has_alpha: bool,
}

impl GeneratedImage {
    /// Read a PNG's header; `None` if it isn't a PNG.
    #[must_use]
    pub fn from_png(png: Vec<u8>) -> Option<Self> {
        let (width, height, has_alpha) = png_info(&png)?;
        Some(Self {
            png,
            width,
            height,
            has_alpha,
        })
    }

    /// A PNG is kept as sent (never decoded); any other format a service sends (Gemini sends
    /// opaque results as JPEG) is decoded and re-encoded as PNG. CPU work: call it off the async
    /// threads. `None` if the bytes aren't a picture.
    #[must_use]
    pub fn from_any(bytes: Vec<u8>) -> Option<Self> {
        if png_info(&bytes).is_some() {
            return Self::from_png(bytes);
        }
        let decoded = image::load_from_memory(&bytes).ok()?;
        encode_rgba(decoded.to_rgba8()).ok()
    }
}

/// A PNG's width, height and whether it has an alpha channel, from its header (the first 33
/// bytes) without decoding it. `None` if it isn't a PNG.
#[must_use]
pub fn png_info(bytes: &[u8]) -> Option<(u32, u32, bool)> {
    const SIGNATURE: [u8; 8] = [0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a];
    if bytes.len() < 26 || bytes[..8] != SIGNATURE || &bytes[12..16] != b"IHDR" {
        return None;
    }
    let width = u32::from_be_bytes(bytes[16..20].try_into().ok()?);
    let height = u32::from_be_bytes(bytes[20..24].try_into().ok()?);
    // colour types 4 (grey + alpha) and 6 (RGBA) carry alpha
    let has_alpha = matches!(bytes[25], 4 | 6);
    Some((width, height, has_alpha))
}

/// Encode RGBA pixels as PNG.
pub fn encode_rgba(image: image::RgbaImage) -> Result<GeneratedImage, image::ImageError> {
    let (width, height) = image.dimensions();
    let has_alpha = image.pixels().any(|pixel| pixel.0[3] < 255);
    let mut png = Vec::new();
    image::DynamicImage::ImageRgba8(image).write_to(&mut png, image::ImageOutputFormat::Png)?;
    Ok(GeneratedImage {
        png,
        width,
        height,
        has_alpha,
    })
}

/// The supported aspect ratio (`w:h`) nearest to a picture's, compared on a log scale so 2:1
/// and 1:2 are equally far from 1:1. Square when the size is unknown.
#[must_use]
pub fn nearest_aspect_ratio(width: u32, height: u32, supported: &[&'static str]) -> &'static str {
    let ratio_of = |s: &str| -> Option<f64> {
        let (w, h) = s.split_once(':')?;
        Some(w.parse::<f64>().ok()? / h.parse::<f64>().ok()?)
    };
    if width == 0 || height == 0 {
        return supported
            .iter()
            .copied()
            .find(|s| *s == "1:1")
            .unwrap_or(supported[0]);
    }
    let target = (f64::from(width) / f64::from(height)).ln();
    supported
        .iter()
        .copied()
        .min_by(|a, b| {
            let da = ratio_of(a).map_or(f64::MAX, |r| (r.ln() - target).abs());
            let db = ratio_of(b).map_or(f64::MAX, |r| (r.ln() - target).abs());
            da.total_cmp(&db)
        })
        .unwrap_or(supported[0])
}

#[cfg(test)]
mod tests {
    use super::*;

    fn rgb_png() -> Vec<u8> {
        let mut png = Vec::new();
        image::DynamicImage::ImageRgb8(image::RgbImage::new(5, 4))
            .write_to(&mut png, image::ImageOutputFormat::Png)
            .unwrap();
        png
    }

    #[test]
    fn reads_png_headers_without_decoding() {
        let tiny = encode_rgba(image::RgbaImage::from_pixel(
            3,
            2,
            image::Rgba([10, 20, 30, 0]),
        ))
        .unwrap()
        .png;
        assert_eq!(png_info(&tiny), Some((3, 2, true)));
        assert_eq!(png_info(&rgb_png()), Some((5, 4, false)));
        assert_eq!(png_info(b"GIF89a, not a png at all, really"), None);
        assert_eq!(png_info(&[0x89, b'P']), None);
    }

    #[test]
    fn jpeg_becomes_png_and_png_is_kept() {
        let png = rgb_png();
        assert_eq!(GeneratedImage::from_any(png.clone()).unwrap().png, png);
        let mut jpeg = Vec::new();
        image::DynamicImage::ImageRgb8(image::RgbImage::new(8, 6))
            .write_to(&mut jpeg, image::ImageOutputFormat::Jpeg(90))
            .unwrap();
        let out = GeneratedImage::from_any(jpeg).unwrap();
        assert_eq!((out.width, out.height, out.has_alpha), (8, 6, false));
        assert!(png_info(&out.png).is_some());
        assert!(GeneratedImage::from_any(b"nope".to_vec()).is_none());
    }

    #[test]
    fn aspect_ratios() {
        let supported = ["1:1", "3:2", "2:3", "16:9", "9:16", "4:3"];
        assert_eq!(nearest_aspect_ratio(384, 256, &supported), "3:2");
        assert_eq!(nearest_aspect_ratio(1920, 1080, &supported), "16:9");
        assert_eq!(nearest_aspect_ratio(1000, 1010, &supported), "1:1");
        assert_eq!(nearest_aspect_ratio(600, 900, &supported), "2:3");
        assert_eq!(nearest_aspect_ratio(600, 1000, &supported), "9:16");
        assert_eq!(nearest_aspect_ratio(0, 0, &supported), "1:1");
    }
}
