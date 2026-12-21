//! Pixel work for AI-edit sessions: the working box every stored variation fits in, the small
//! copy sent to Claude, and masks. Everything here is blocking: call it from `spawn_blocking`.

use image::{imageops::FilterType, DynamicImage, GenericImageView, ImageOutputFormat, RgbaImage};
use std::io::Cursor;

use crate::service::recraft::{encode_dynamic, encode_rgba, RecraftImage};

/// Shortest side Recraft accepts
pub const MIN_SIDE: u32 = 256;
/// Longest side Recraft accepts
pub const MAX_SIDE: u32 = 4096;
/// Most pixels a stored variation has (2048²). Tighter than Recraft's 16 MP so every variation
/// stays well under its 20 MB file limit, and decodes stay small.
pub const MAX_PIXELS: u64 = 2048 * 2048;
/// A source over this many pixels is refused before decoding it. The API runs with 256 MiB: a
/// 16 MP source decodes to at most 64 MB (RGBA), plus the fitted copy.
pub const MAX_SOURCE_PIXELS: u64 = 16_000_000;
/// Most result pixels one Recraft call may make (n x the base's pixels): at most 2 results per
/// call above about 2 MP
pub const MAX_RESULT_PIXELS_PER_CALL: u64 = 2 * MAX_PIXELS;
/// Longest side of the copy sent to Claude
pub const CLAUDE_MAX_SIDE: u32 = 1568;
/// Crisp upscale is 4x linear: refuse it above this many pixels (the result would be over
/// 16 MP, which Recraft refuses and we would throw away)
pub const CRISP_UPSCALE_MAX_PIXELS: u64 = 1024 * 1024;

/// Why a picture can't be used.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PixelError {
    /// Not an image we can read
    NotAnImage,
    /// Far too many pixels to decode
    TooLarge,
    /// Too long and thin to fit the working box (beyond 16:1)
    UnsupportedShape,
}

impl PixelError {
    /// Plain words for the admin
    #[must_use]
    pub const fn describe(&self) -> &'static str {
        match self {
            Self::NotAnImage => "This image's file can't be read",
            Self::TooLarge => "This image is too large to edit",
            Self::UnsupportedShape => {
                "This image's shape isn't supported: it's too long and thin to edit"
            }
        }
    }
}

/// The size a `width`×`height` picture is scaled to so it fits the working box: short side at
/// least [`MIN_SIDE`], long side at most [`MAX_SIDE`], at most [`MAX_PIXELS`]. Unchanged when it
/// already fits.
#[allow(clippy::cast_precision_loss, clippy::manual_checked_ops)]
pub fn fit_box(width: u32, height: u32) -> Result<(u32, u32), PixelError> {
    if width == 0 || height == 0 {
        return Err(PixelError::NotAnImage);
    }
    let (w, h) = (u64::from(width), u64::from(height));
    let (short, long) = (w.min(h), w.max(h));
    let fits = |w: u64, h: u64| {
        w.min(h) >= u64::from(MIN_SIDE) && w.max(h) <= u64::from(MAX_SIDE) && w * h <= MAX_PIXELS
    };
    if fits(w, h) {
        return Ok((width, height));
    }
    let (new_w, new_h) = if short < u64::from(MIN_SIDE) {
        // upscale: the short side becomes exactly MIN_SIDE, the long side rounds up
        let scaled_long = (long * u64::from(MIN_SIDE)).div_ceil(short);
        if w <= h {
            (u64::from(MIN_SIDE), scaled_long)
        } else {
            (scaled_long, u64::from(MIN_SIDE))
        }
    } else {
        // downscale: the largest scale that fits both the side and pixel limits, rounded down
        let by_side = f64::from(MAX_SIDE) / long as f64;
        let by_pixels = (MAX_PIXELS as f64 / (w * h) as f64).sqrt();
        let scale = by_side.min(by_pixels);
        (
            ((w as f64 * scale).floor() as u64).max(1),
            ((h as f64 * scale).floor() as u64).max(1),
        )
    };
    if fits(new_w, new_h) {
        Ok((new_w as u32, new_h as u32))
    } else {
        Err(PixelError::UnsupportedShape)
    }
}

/// A picture's size, read from its header without decoding it.
pub fn dimensions(bytes: &[u8]) -> Result<(u32, u32), PixelError> {
    image::io::Reader::new(Cursor::new(bytes))
        .with_guessed_format()
        .map_err(|_| PixelError::NotAnImage)?
        .into_dimensions()
        .map_err(|_| PixelError::NotAnImage)
}

/// Resize RGBA pixels with premultiplied alpha, so the colour of fully transparent pixels doesn't
/// bleed into a sticker's edges.
#[must_use]
#[allow(clippy::manual_checked_ops)]
pub fn resize_rgba(mut image: RgbaImage, width: u32, height: u32) -> RgbaImage {
    if image.dimensions() == (width, height) {
        return image;
    }
    let upscaling =
        u64::from(width) * u64::from(height) > u64::from(image.width()) * u64::from(image.height());
    let filter = if upscaling {
        FilterType::Lanczos3
    } else {
        FilterType::Triangle
    };
    let opaque = image.pixels().all(|p| p.0[3] == 255);
    if opaque {
        return image::imageops::resize(&image, width, height, filter);
    }
    // premultiply in place: no second full-size copy
    for pixel in image.pixels_mut() {
        let a = u16::from(pixel.0[3]);
        for channel in &mut pixel.0[..3] {
            *channel = ((u16::from(*channel) * a + 127) / 255) as u8;
        }
    }
    let mut resized = image::imageops::resize(&image, width, height, filter);
    drop(image);
    for pixel in resized.pixels_mut() {
        let a = u16::from(pixel.0[3]);
        if a == 0 {
            pixel.0 = [0, 0, 0, 0];
        } else {
            for channel in &mut pixel.0[..3] {
                *channel = ((u16::from(*channel) * 255 + a / 2) / a).min(255) as u8;
            }
        }
    }
    resized
}

/// Decode a source picture and fit it to the working box. Refuses absurd sizes before decoding.
pub fn normalize_source(bytes: &[u8]) -> Result<RecraftImage, PixelError> {
    let (width, height) = dimensions(bytes)?;
    if u64::from(width) * u64::from(height) > MAX_SOURCE_PIXELS {
        return Err(PixelError::TooLarge);
    }
    let target = fit_box(width, height)?;
    let image = image::load_from_memory(bytes).map_err(|_| PixelError::NotAnImage)?;
    fit_decoded(image, target)
}

/// Resize a decoded picture to `target`: opaque pictures directly (no RGBA copy), transparent
/// ones with premultiplied alpha.
fn fit_decoded(image: DynamicImage, target: (u32, u32)) -> Result<RecraftImage, PixelError> {
    if image.dimensions() == target {
        return encode_dynamic(image).map_err(|_| PixelError::NotAnImage);
    }
    if image.color().has_alpha() {
        return encode_rgba(resize_rgba(image.into_rgba8(), target.0, target.1))
            .map_err(|_| PixelError::NotAnImage);
    }
    let upscaling = u64::from(target.0) * u64::from(target.1)
        > u64::from(image.width()) * u64::from(image.height());
    let filter = if upscaling {
        FilterType::Lanczos3
    } else {
        FilterType::Triangle
    };
    encode_dynamic(image.resize_exact(target.0, target.1, filter))
        .map_err(|_| PixelError::NotAnImage)
}

/// A Recraft result fitted to the working box (downscaled if it's bigger; never upscaled, as
/// results are at least their input's size).
pub fn fit_result(image: RecraftImage) -> Result<RecraftImage, PixelError> {
    let target = fit_box(image.width, image.height)?;
    if target == (image.width, image.height) {
        return Ok(image);
    }
    let png = image.png;
    let decoded = image::load_from_memory(&png).map_err(|_| PixelError::NotAnImage)?;
    drop(png);
    fit_decoded(decoded, target)
}

/// The copy of a variation sent to Claude: long side at most [`CLAUDE_MAX_SIDE`], JPEG when it's
/// opaque, PNG otherwise. Returns the media type and the bytes.
pub fn claude_preview(png: &[u8], has_alpha: bool) -> Result<(&'static str, Vec<u8>), PixelError> {
    let image = image::load_from_memory(png).map_err(|_| PixelError::NotAnImage)?;
    let (width, height) = image.dimensions();
    let image = if width.max(height) > CLAUDE_MAX_SIDE {
        image.resize(CLAUDE_MAX_SIDE, CLAUDE_MAX_SIDE, FilterType::Triangle)
    } else {
        image
    };
    let mut out = Vec::new();
    if has_alpha {
        DynamicImage::ImageRgba8(image.into_rgba8())
            .write_to(&mut out, ImageOutputFormat::Png)
            .map_err(|_| PixelError::NotAnImage)?;
        Ok(("image/png", out))
    } else {
        DynamicImage::ImageRgb8(image.into_rgb8())
            .write_to(&mut out, ImageOutputFormat::Jpeg(85))
            .map_err(|_| PixelError::NotAnImage)?;
        Ok(("image/jpeg", out))
    }
}

/// Whether bytes start with the PNG signature
#[must_use]
pub fn is_png(bytes: &[u8]) -> bool {
    bytes.starts_with(&[0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a])
}

/// A painted mask made ready for Recraft: single-channel 8-bit grayscale, every pixel 0 or 255
/// (white = change), at `width`×`height` (resized with nearest neighbour when it differs). A
/// pixel counts as painted when it's mostly opaque and light, so both a black-and-white export
/// and white paint on a transparent canvas work. Returns the PNG and whether anything is painted.
pub fn prepare_mask(png: &[u8], width: u32, height: u32) -> Result<(Vec<u8>, bool), PixelError> {
    if !is_png(png) {
        return Err(PixelError::NotAnImage);
    }
    let (mask_w, mask_h) = dimensions(png)?;
    if u64::from(mask_w) * u64::from(mask_h) > MAX_SOURCE_PIXELS {
        return Err(PixelError::TooLarge);
    }
    let rgba = image::load_from_memory(png)
        .map_err(|_| PixelError::NotAnImage)?
        .into_rgba8();
    let mut gray = image::GrayImage::new(mask_w, mask_h);
    for (x, y, pixel) in rgba.enumerate_pixels() {
        let [r, g, b, a] = pixel.0;
        let luma = (u32::from(r) * 299 + u32::from(g) * 587 + u32::from(b) * 114) / 1000;
        let on = a >= 128 && luma >= 128;
        gray.put_pixel(x, y, image::Luma([if on { 255 } else { 0 }]));
    }
    let gray = if (mask_w, mask_h) == (width, height) {
        gray
    } else {
        image::imageops::resize(&gray, width, height, FilterType::Nearest)
    };
    let painted = gray.pixels().any(|p| p.0[0] == 255);
    let mut out = Vec::new();
    DynamicImage::ImageLuma8(gray)
        .write_to(&mut out, ImageOutputFormat::Png)
        .map_err(|_| PixelError::NotAnImage)?;
    Ok((out, painted))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fit_box_cases() {
        // fits: unchanged
        assert_eq!(fit_box(1920, 1080), Ok((1920, 1080)));
        assert_eq!(fit_box(256, 256), Ok((256, 256)));
        assert_eq!(fit_box(2048, 2048), Ok((2048, 2048)));
        // small: upscaled so the short side is 256, long side rounded up
        assert_eq!(fit_box(192, 128), Ok((384, 256)));
        assert_eq!(fit_box(100, 300), Ok((256, 768)));
        assert_eq!(fit_box(3, 2), Ok((384, 256)));
        // large: downscaled under the pixel cap, rounded down
        let (w, h) = fit_box(5000, 5000).unwrap();
        assert_eq!((w, h), (2048, 2048));
        let (w, h) = fit_box(4000, 3000).unwrap();
        assert!(u64::from(w) * u64::from(h) <= MAX_PIXELS && w <= MAX_SIDE && h >= MIN_SIDE);
        assert_eq!((w, h), (2364, 1773));
        // long and thin: the long side limit decides
        assert_eq!(fit_box(8000, 500), Ok((4096, 256)));
        // too thin to fit both limits
        assert_eq!(fit_box(4096, 200), Err(PixelError::UnsupportedShape));
        assert_eq!(fit_box(20000, 100), Err(PixelError::UnsupportedShape));
        assert_eq!(fit_box(0, 10), Err(PixelError::NotAnImage));
    }

    fn png_of(image: RgbaImage) -> Vec<u8> {
        encode_rgba(image).unwrap().png
    }

    #[test]
    fn normalizes_small_sticker_with_clean_edges() {
        // a 64x32 transparent picture with an opaque red square; transparent pixels are green
        let mut image = RgbaImage::from_pixel(64, 32, image::Rgba([0, 255, 0, 0]));
        for x in 16..48 {
            for y in 8..24 {
                image.put_pixel(x, y, image::Rgba([255, 0, 0, 255]));
            }
        }
        let out = normalize_source(&png_of(image)).unwrap();
        assert_eq!((out.width, out.height), (512, 256));
        assert!(out.has_alpha);
        // premultiplied resize: no green bleeds into partly transparent edge pixels
        let decoded = image::load_from_memory(&out.png).unwrap().into_rgba8();
        assert!(decoded
            .pixels()
            .filter(|p| p.0[3] > 0)
            .all(|p| p.0[1] <= p.0[0]));
    }

    #[test]
    fn previews_are_small_and_typed() {
        let opaque = png_of(RgbaImage::from_pixel(
            2000,
            1000,
            image::Rgba([1, 2, 3, 255]),
        ));
        let (mime, bytes) = claude_preview(&opaque, false).unwrap();
        assert_eq!(mime, "image/jpeg");
        assert_eq!(dimensions(&bytes).unwrap(), (1568, 784));
        let clear = png_of(RgbaImage::from_pixel(300, 300, image::Rgba([1, 2, 3, 0])));
        let (mime, _) = claude_preview(&clear, true).unwrap();
        assert_eq!(mime, "image/png");
    }

    #[test]
    fn masks() {
        // not a PNG
        assert_eq!(prepare_mask(b"GIF89a", 10, 10), Err(PixelError::NotAnImage));
        // white paint on a transparent canvas, at half size: resized, thresholded, grayscale
        let mut canvas = RgbaImage::from_pixel(10, 5, image::Rgba([0, 0, 0, 0]));
        canvas.put_pixel(0, 0, image::Rgba([255, 255, 255, 255]));
        let (png, painted) = prepare_mask(&png_of(canvas), 20, 10).unwrap();
        assert!(painted);
        let decoded = image::load_from_memory(&png).unwrap();
        assert_eq!(decoded.dimensions(), (20, 10));
        assert!(matches!(decoded, DynamicImage::ImageLuma8(_)));
        let gray = decoded.into_luma8();
        assert!(gray.pixels().all(|p| p.0[0] == 0 || p.0[0] == 255));
        assert_eq!(gray.get_pixel(1, 1).0[0], 255);
        assert_eq!(gray.get_pixel(10, 5).0[0], 0);
        // nothing painted
        let blank = RgbaImage::from_pixel(4, 4, image::Rgba([0, 0, 0, 255]));
        let (_, painted) = prepare_mask(&png_of(blank), 4, 4).unwrap();
        assert!(!painted);
    }
}
