use image::{
    codecs::gif::GifDecoder, imageops::FilterType, AnimationDecoder, DynamicImage,
    GenericImageView, ImageOutputFormat, RgbaImage,
};
use shared::domain::{animation::AnimationKind, audio::AudioKind, image::ImageSize};
use shared::media::MediaKind as SharedMediaKind;

/// Kinds of media used with the web media library
#[repr(i16)]
#[derive(Copy, Clone, Debug, sqlx::Type)]
pub enum MediaKind {
    /// Media is a Png, and a Sticker Image
    PngStickerImage = 0,

    /// Media is a Gif, and Animated
    GifAnimation = 1,

    /// Media is a Spritesheet, and Animated
    SpritesheetAnimation = 2,

    /// Media is a Png, and an Canvas Image
    PngCanvasImage = 3,

    /// Media is a Mp3, and Audio
    Mp3Audio = 4,
}

impl MediaKind {
    pub fn to_shared(self) -> SharedMediaKind {
        match self {
            Self::PngStickerImage | Self::PngCanvasImage => SharedMediaKind::Image,
            Self::GifAnimation => SharedMediaKind::Animation(AnimationKind::Gif),
            Self::SpritesheetAnimation => SharedMediaKind::Animation(AnimationKind::Spritesheet),
            Self::Mp3Audio => SharedMediaKind::Audio(AudioKind::Mp3),
        }
    }
}

// todo: use a better method for this
pub fn detect_image_kind(data: &[u8]) -> anyhow::Result<MediaKind> {
    let decoder = GifDecoder::new(&*data);

    let frames = match decoder {
        Ok(decoder) => decoder.into_frames().count(),
        Err(image::ImageError::Decoding(_)) => return Ok(MediaKind::PngStickerImage),
        Err(e) => return Err(e.into()),
    };

    if frames < 2 {
        Ok(MediaKind::PngStickerImage)
    } else {
        Ok(MediaKind::GifAnimation)
    }
}

pub fn regenerate_images(
    original: &DynamicImage,
    size: ImageSize,
) -> anyhow::Result<(Vec<u8>, Vec<u8>)> {
    let (width, height) = size.size();
    let resized = match size {
        ImageSize::Canvas => original.resize_exact(width, height, FilterType::Triangle),
        ImageSize::Sticker => shrink_to_fit(original, size),
        ImageSize::UserProfile => original.resize(width, height, FilterType::Nearest),
    };

    Ok((to_png(&resized)?, thumbnail(original)?))
}

fn to_png(image: &DynamicImage) -> anyhow::Result<Vec<u8>> {
    let mut buffer = Vec::new();
    image.write_to(&mut buffer, ImageOutputFormat::Png)?;
    Ok(buffer)
}

fn thumbnail(original: &DynamicImage) -> anyhow::Result<Vec<u8>> {
    let (width, height) = ImageSize::THUMBNAIL_SIZE;
    to_png(&original.thumbnail(width, height))
}

/// Makes a picture that is larger than `size` fit into it, smoothly and in its own proportions.
fn shrink_to_fit(original: &DynamicImage, size: ImageSize) -> DynamicImage {
    let (width, height) = size.size();
    if width >= original.width() && height >= original.height() {
        return original.clone();
    }
    if !original.color().has_alpha() {
        return original.resize(width, height, FilterType::Triangle);
    }

    // The hidden color of transparent pixels must not mix into the edges: colors count by their alpha.
    let mut pixels = original.to_rgba8();
    scale_colors(&mut pixels, |color, alpha| color * alpha / 255);
    let mut resized = DynamicImage::ImageRgba8(pixels)
        .resize(width, height, FilterType::Triangle)
        .into_rgba8();
    scale_colors(&mut resized, |color, alpha| {
        (color * 255).checked_div(alpha).unwrap_or(0).min(255)
    });
    DynamicImage::ImageRgba8(resized)
}

fn scale_colors(pixels: &mut RgbaImage, scale: impl Fn(u32, u32) -> u32) {
    for pixel in pixels.pixels_mut() {
        let alpha = u32::from(pixel[3]);
        if alpha == 255 {
            continue;
        }
        for channel in &mut pixel.0[..3] {
            *channel = scale(u32::from(*channel), alpha) as u8;
        }
    }
}

pub fn generate_images(
    original: &DynamicImage,
    size: ImageSize,
) -> anyhow::Result<(Vec<u8>, Vec<u8>, Vec<u8>)> {
    let (resized, thumbnail) = regenerate_images(original, size)?;
    Ok((to_png(original)?, resized, thumbnail))
}

/// As [`generate_images`], but a user's own background keeps its proportions instead of being stretched.
pub fn generate_user_images(
    original: &DynamicImage,
    size: ImageSize,
) -> anyhow::Result<(Vec<u8>, Vec<u8>, Vec<u8>)> {
    if size != ImageSize::Canvas {
        return generate_images(original, size);
    }
    let resized = shrink_to_fit(original, size);
    Ok((to_png(original)?, to_png(&resized)?, thumbnail(original)?))
}

#[cfg(test)]
mod tests {
    use super::*;
    use image::Rgba;

    fn resized_user_image(original: RgbaImage, size: ImageSize) -> anyhow::Result<RgbaImage> {
        let original = DynamicImage::ImageRgba8(original);
        let (_, resized, _) = generate_user_images(&original, size)?;
        Ok(image::load_from_memory(&resized)?.into_rgba8())
    }

    #[test]
    fn user_background_keeps_its_size_and_proportions() -> anyhow::Result<()> {
        let opaque = |width, height| RgbaImage::from_pixel(width, height, Rgba([9, 8, 7, 255]));
        let size = |width, height| {
            resized_user_image(opaque(width, height), ImageSize::Canvas).map(|r| r.dimensions())
        };
        assert_eq!(size(1920, 1080)?, (1920, 1080));
        assert_eq!(size(2160, 2160)?, (1080, 1080));
        assert_eq!(size(300, 200)?, (300, 200));
        Ok(())
    }

    #[test]
    fn hidden_colors_stay_out_of_the_edges() -> anyhow::Result<()> {
        // White lines between transparent black ones.
        let stripes = RgbaImage::from_fn(2880, 400, |x, _| {
            Rgba(if x % 2 == 0 { [255; 4] } else { [0; 4] })
        });
        let resized = resized_user_image(stripes, ImageSize::Sticker)?;
        assert!(resized.pixels().all(|p| p[3] > 0 && p[0] >= 250));
        Ok(())
    }

    #[ignore] // slow
    #[test]
    fn regenerate_sticker_square() -> anyhow::Result<()> {
        let original = include_bytes!("../fixtures/images/large-sticker.png");
        let original = image::load_from_memory(original)?;

        assert_eq!((1523, 1524), original.dimensions());

        let (resized, _thumbnail) = regenerate_images(&original, ImageSize::Sticker)?;

        let resized = image::load_from_memory(&resized)?;

        assert_eq!((809, 810), resized.dimensions());

        Ok(())
    }

    #[ignore] // slow
    #[test]
    fn regenerate_sticker_tall() -> anyhow::Result<()> {
        let original = include_bytes!("../fixtures/images/city-wide.png");
        let original = image::load_from_memory(original)?;

        assert_eq!((1500, 418), original.dimensions());

        let (resized, _thumbnail) = regenerate_images(&original, ImageSize::Sticker)?;

        let resized = image::load_from_memory(&resized)?;

        assert_eq!((1440, 401), resized.dimensions());

        Ok(())
    }
}
