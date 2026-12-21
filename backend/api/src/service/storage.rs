use ji_core::config::{
    ANIMATION_BODY_SIZE_LIMIT, AUDIO_BODY_SIZE_LIMIT, IMAGE_BODY_SIZE_LIMIT, PDF_BODY_SIZE_LIMIT,
};
use shared::media::{FileKind, PngImageFile};

pub struct Client;

impl Client {
    pub fn file_size_limit(file_kind: &FileKind) -> Option<usize> {
        match file_kind {
            FileKind::AnimationGif => Some(ANIMATION_BODY_SIZE_LIMIT),
            FileKind::ImagePng(PngImageFile::Original) => Some(IMAGE_BODY_SIZE_LIMIT),
            FileKind::AudioMp3 => Some(AUDIO_BODY_SIZE_LIMIT),
            FileKind::DocumentPdf => Some(PDF_BODY_SIZE_LIMIT),
            _ => unimplemented!("File type size limit undefined!"),
        }
    }
}

/// Which bucket a file lives in.
#[derive(Copy, Clone, Debug, PartialEq, Eq, Hash)]
pub enum Bucket {
    /// The public media (uploads) bucket. Library images live here.
    Media,
    /// The private processing bucket. AI-edit session files live here.
    Processing,
}

/// Object storage: what the AI-edit feature needs from S3 (GCS through its S3 interop), behind a
/// trait so tests can record every write.
#[allow(async_fn_in_trait)]
pub trait FileStore {
    /// The object's bytes.
    async fn get(&self, bucket: Bucket, key: &str) -> anyhow::Result<Vec<u8>>;

    /// Write an object.
    async fn put(
        &self,
        bucket: Bucket,
        key: &str,
        bytes: Vec<u8>,
        content_type: &str,
    ) -> anyhow::Result<()>;

    /// Delete an object. Deleting a missing object is not an error.
    async fn delete(&self, bucket: Bucket, key: &str) -> anyhow::Result<()>;

    /// The object's size in bytes, without reading it.
    async fn size(&self, bucket: Bucket, key: &str) -> anyhow::Result<u64> {
        Ok(self.get(bucket, key).await?.len() as u64)
    }

    /// The first `len` bytes of an object (e.g. an image's header), without reading the rest.
    async fn get_prefix(&self, bucket: Bucket, key: &str, len: u64) -> anyhow::Result<Vec<u8>> {
        let mut bytes = self.get(bucket, key).await?;
        bytes.truncate(usize::try_from(len).unwrap_or(usize::MAX));
        Ok(bytes)
    }

    /// The object's public URL, when its bucket is public (the media bucket, behind the uploads
    /// domain); `None` means use a presigned URL.
    fn public_url(&self, _bucket: Bucket, _key: &str) -> Option<String> {
        None
    }

    /// A presigned GET URL, valid for `expires`, that answers with `content_disposition` when
    /// one is given.
    async fn presign_get(
        &self,
        bucket: Bucket,
        key: &str,
        expires: std::time::Duration,
        content_disposition: Option<String>,
    ) -> anyhow::Result<String>;
}
