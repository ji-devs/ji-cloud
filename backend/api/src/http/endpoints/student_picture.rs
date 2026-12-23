//! Pictures and recordings for the JIGs that students make: their own, Jigzi's library and the web.

use actix_web::{
    web::{Data, Json, Payload, Query, ServiceConfig},
    HttpResponse,
};
use futures::TryStreamExt;
use image::io::Reader;
use ji_core::settings::RuntimeSettings;
use shared::{
    api::{endpoints::student, ApiEndpoint, PathParts},
    domain::{
        audio::AudioId,
        image::{ImageFileKind, ImageId, ImageSize},
        module::body::{Audio, Image},
        search::{ImageType, WebImageSearchResponse},
        student::StudentPicturesResponse,
    },
    media::{FileKind, MediaLibrary, PngImageFile},
};
use sqlx::PgPool;
use std::io::Cursor;

use crate::{
    db::{self, student_media},
    error::{StudentJig as Error, Upload},
    extractor::TokenStudent,
    image_ops::{generate_images, MediaKind},
    service::{s3, ServiceData},
};

/// The studio makes pictures smaller before it sends them, so this is generous.
const MAX_PICTURE_BYTES: usize = 10 * 1024 * 1024;
/// The studio records for a minute at most, which is well under half of this
const MAX_RECORDING_BYTES: usize = 3 * 1024 * 1024;
/// A small file can unpack into an enormous picture
const MAX_PICTURE_PIXELS: u64 = 16_000_000;
const PICTURES_PER_PAGE: u32 = 40;
/// The only site that web search finds pictures on
const WEB_PICTURE_HOST: &str = "pixabay.com";

/// Makes the three sizes. Writing the picture anew also leaves out anything hidden in the file,
/// such as where a photo was taken.
fn read_picture(file: Vec<u8>) -> Result<(Vec<u8>, Vec<u8>, Vec<u8>), Upload> {
    let reader = |file| Reader::new(Cursor::new(file)).with_guessed_format();
    let (width, height) = reader(&file)?
        .into_dimensions()
        .map_err(|_| Upload::InvalidMedia)?;
    if u64::from(width) * u64::from(height) > MAX_PICTURE_PIXELS {
        return Err(Upload::FileTooLarge);
    }
    let picture = reader(&file)?.decode().map_err(|_| Upload::InvalidMedia)?;
    Ok(generate_images(&picture, ImageSize::Sticker)?)
}

async fn read_file(mut payload: Payload, max_bytes: usize) -> Result<Vec<u8>, Error> {
    let mut file = Vec::new();
    while let Some(chunk) = payload.try_next().await? {
        if file.len() + chunk.len() > max_bytes {
            return Err(Error::Upload(Upload::FileTooLarge));
        }
        file.extend_from_slice(&chunk);
    }
    Ok(file)
}

async fn upload(
    db: Data<PgPool>,
    s3: ServiceData<s3::Client>,
    student: TokenStudent,
    payload: Payload,
) -> Result<HttpResponse, Error> {
    let file = read_file(payload, MAX_PICTURE_BYTES).await?;
    let (original, resized, thumbnail) = tokio::task::spawn_blocking(move || read_picture(file))
        .await?
        .map_err(Error::Upload)?;

    let id = student_media::create(&db, student.0, student_media::Kind::Picture).await?;
    if let Err(e) = s3
        .upload_png_images(MediaLibrary::User, id, original, resized, thumbnail)
        .await
    {
        student_media::delete(&db, id).await?;
        return Err(e.into());
    }
    Ok(HttpResponse::Created().json(Image {
        id: ImageId(id),
        lib: MediaLibrary::User,
        kind: ImageFileKind::Png,
    }))
}

/// Whether a file starts the way MP3 files do: with a tag or a frame of sound.
fn is_mp3(file: &[u8]) -> bool {
    match file {
        [b'I', b'D', b'3', ..] => true,
        // The start of a frame, then "layer 3"
        [0xFF, second, ..] => second & 0xE6 == 0xE2,
        _ => false,
    }
}

async fn upload_recording(
    db: Data<PgPool>,
    s3: ServiceData<s3::Client>,
    student: TokenStudent,
    payload: Payload,
) -> Result<HttpResponse, Error> {
    let file = read_file(payload, MAX_RECORDING_BYTES).await?;
    if !is_mp3(&file) {
        return Err(Error::Upload(Upload::InvalidMedia));
    }
    let id = student_media::create(&db, student.0, student_media::Kind::Recording).await?;
    if let Err(e) = s3
        .upload_media(file, MediaLibrary::User, id, FileKind::AudioMp3)
        .await
    {
        student_media::delete(&db, id).await?;
        return Err(e.into());
    }
    Ok(HttpResponse::Created().json(Audio {
        id: AudioId(id),
        lib: MediaLibrary::User,
    }))
}

async fn library(
    db: Data<PgPool>,
    algolia: ServiceData<crate::algolia::Client>,
    _student: TokenStudent,
    query: Query<<student::LibraryPictures as ApiEndpoint>::Req>,
) -> Result<Json<StudentPicturesResponse>, Error> {
    let (ids, _, _) = algolia
        .search_image(
            &query.q,
            Some(ImageSize::Sticker),
            None,
            None,
            Some(true),
            &[],
            &[],
            &[],
            &[],
            &[],
            &[],
            PICTURES_PER_PAGE,
        )
        .await?
        .unwrap_or_default();
    let pictures = db::image::get(&db, &ids)
        .map_ok(|picture| Image {
            id: picture.id,
            lib: MediaLibrary::Global,
            kind: picture.kind,
        })
        .try_collect()
        .await?;
    Ok(Json(StudentPicturesResponse { pictures }))
}

async fn web(
    settings: Data<RuntimeSettings>,
    _student: TokenStudent,
    query: Query<<student::WebPictures as ApiEndpoint>::Req>,
) -> Result<Json<WebImageSearchResponse>, Error> {
    Ok(Json(match &settings.pixabay_search_key {
        Some(key) => crate::image_search::get_images(&query.q, Some(ImageType::All), key).await?,
        None => WebImageSearchResponse { images: Vec::new() },
    }))
}

/// The server fetches this address, so it mustn't be one that a visitor makes up.
fn is_from_search(url: &url::Url) -> bool {
    url.scheme() == "https"
        && url.host_str().is_some_and(|host| {
            host == WEB_PICTURE_HOST || host.ends_with(&format!(".{WEB_PICTURE_HOST}"))
        })
}

/// Copies a picture from the web search into Jigzi, so that it goes on working.
async fn add_web(
    db: Data<PgPool>,
    s3: ServiceData<s3::Client>,
    _student: TokenStudent,
    req: Json<<student::AddWebPicture as ApiEndpoint>::Req>,
) -> Result<Json<Image>, Error> {
    if !is_from_search(&req.url) {
        return Err(Error::BadRequest("Not a picture from the search".into()));
    }
    let (id, kind, _) = db::media::create(&db, &s3, &req.url.to_string()).await?;
    Ok(Json(Image {
        id: ImageId(id),
        lib: MediaLibrary::Web,
        kind: match kind {
            MediaKind::GifAnimation => ImageFileKind::Gif,
            _ => ImageFileKind::Png,
        },
    }))
}

pub fn configure(cfg: &mut ServiceConfig) {
    cfg.route(
        <student::UploadPicture as ApiEndpoint>::Path::PATH,
        student::UploadPicture::METHOD.route().to(upload),
    )
    .route(
        <student::UploadRecording as ApiEndpoint>::Path::PATH,
        student::UploadRecording::METHOD
            .route()
            .to(upload_recording),
    )
    .route(
        <student::LibraryPictures as ApiEndpoint>::Path::PATH,
        student::LibraryPictures::METHOD.route().to(library),
    )
    .route(
        <student::WebPictures as ApiEndpoint>::Path::PATH,
        student::WebPictures::METHOD.route().to(web),
    )
    .route(
        <student::AddWebPicture as ApiEndpoint>::Path::PATH,
        student::AddWebPicture::METHOD.route().to(add_web),
    );
}

#[cfg(test)]
mod tests {
    use super::{is_from_search, is_mp3};

    #[test]
    fn recordings_are_mp3() {
        assert!(is_mp3(b"ID3\x04"));
        assert!(is_mp3(&[0xFF, 0xFB, 0x90]));
        for other in [&b""[..], &[0xFF], &[0xFF, 0xD8, 0xFF], b"<html>", b"OggS"] {
            assert!(!is_mp3(other), "{other:?}");
        }
    }

    #[test]
    fn only_fetches_from_the_search_site() {
        for (url, ok) in [
            ("https://pixabay.com/get/a.jpg", true),
            ("https://cdn.pixabay.com/photo/a.jpg", true),
            ("http://pixabay.com/get/a.jpg", false),
            ("https://notpixabay.com/a.jpg", false),
            ("https://pixabay.com.example.org/a.jpg", false),
            ("https://pixabay.com@169.254.169.254/a.jpg", false),
            ("https://localhost/a.jpg", false),
        ] {
            assert_eq!(is_from_search(&url.parse().unwrap()), ok, "{url}");
        }
    }
}
