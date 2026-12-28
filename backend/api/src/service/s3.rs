use anyhow::Context;
use aws_credential_types::Credentials;
use aws_sdk_s3::{
    config::Region, presigning::PresigningConfig, primitives::ByteStream, types::MetadataDirective,
    Client as S3Client,
};
use ji_core::settings::S3Settings;
use percent_encoding::{utf8_percent_encode, AsciiSet, NON_ALPHANUMERIC};
use shared::media::{self, media_key, FileKind, MediaLibrary, PngImageFile};
use std::time::Duration;
use tracing::instrument;
use uuid::Uuid;

use super::storage::{Bucket, FileStore};

/// What a key keeps in the header that names the source of a copy
const COPY_SOURCE: &AsciiSet = &NON_ALPHANUMERIC
    .remove(b'/')
    .remove(b'-')
    .remove(b'_')
    .remove(b'.')
    .remove(b'~');

#[derive(Clone)]
pub struct Client {
    media_bucket: String,
    processing_bucket: String,
    html_packages_bucket: String,
    client: S3Client,
}

impl Client {
    pub fn new(s3_settings: S3Settings) -> anyhow::Result<Self> {
        let S3Settings {
            endpoint,
            media_bucket,
            processing_bucket,
            html_packages_bucket,
            access_key_id,
            secret_access_key,
        } = s3_settings;

        let credentials = Credentials::new(access_key_id, secret_access_key, None, None, "static");

        let config = aws_sdk_s3::config::Builder::new()
            .behavior_version_latest()
            .region(Region::new("auto"))
            .endpoint_url(endpoint)
            .credentials_provider(credentials)
            .force_path_style(true)
            // GCS sends the whole object's checksum even for a ranged GET, which the SDK would
            // reject: check response checksums only where S3 requires it
            .response_checksum_validation(
                aws_sdk_s3::config::ResponseChecksumValidation::WhenRequired,
            )
            .build();

        let client = S3Client::from_conf(config);

        Ok(Self {
            media_bucket,
            processing_bucket,
            html_packages_bucket,
            client,
        })
    }

    #[instrument(skip(self, library, original, resized, thumbnail))]
    pub async fn upload_png_images(
        &self,
        library: MediaLibrary,
        image: Uuid,
        original: Vec<u8>,
        resized: Vec<u8>,
        thumbnail: Vec<u8>,
    ) -> anyhow::Result<()> {
        self.upload_media(
            original,
            library,
            image,
            FileKind::ImagePng(PngImageFile::Original),
        )
        .await?;
        self.upload_media(
            resized,
            library,
            image,
            FileKind::ImagePng(PngImageFile::Resized),
        )
        .await?;
        self.upload_media(
            thumbnail,
            library,
            image,
            FileKind::ImagePng(PngImageFile::Thumbnail),
        )
        .await?;

        Ok(())
    }

    pub async fn delete_media(&self, library: MediaLibrary, file: FileKind, id: Uuid) {
        let key = media_key(library, id, file);
        if let Err(err) = self.try_delete(key.clone()).await {
            log::warn!("failed to delete {} from s3: {}", key, err);
        }
    }

    /// Like [`Self::delete_media`], for when it has to be known that the file is gone.
    pub async fn try_delete_media(
        &self,
        library: MediaLibrary,
        file: FileKind,
        id: Uuid,
    ) -> anyhow::Result<()> {
        self.try_delete(media_key(library, id, file)).await
    }

    // note: does nothing if object doesn't exist.
    async fn try_delete(&self, key: String) -> anyhow::Result<()> {
        let deleted = self
            .client
            .delete_object()
            .bucket(&self.media_bucket)
            .key(key)
            .send()
            .await;

        match deleted {
            // Google's storage answers 404 for a file that is already gone
            Err(err) if err.raw_response().map(|r| r.status().as_u16()) == Some(404) => Ok(()),
            deleted => deleted.map(drop).context("failed to delete object from s3"),
        }
    }

    async fn upload_media_to_bucket(
        &self,
        data: Vec<u8>,
        library: MediaLibrary,
        id: Uuid,
        file_kind: FileKind,
        bucket: String,
    ) -> anyhow::Result<()> {
        let content_length = data.len() as i64;

        self.client
            .put_object()
            .bucket(bucket)
            .key(media::media_key(library, id, file_kind))
            .content_length(content_length)
            .content_type(file_kind.content_type())
            .body(ByteStream::from(data))
            .send()
            .await
            .context("failed to upload object to s3")?;

        Ok(())
    }

    pub async fn upload_media(
        &self,
        data: Vec<u8>,
        library: MediaLibrary,
        id: Uuid,
        file_kind: FileKind,
    ) -> anyhow::Result<()> {
        self.upload_media_to_bucket(data, library, id, file_kind, self.media_bucket.clone())
            .await
    }
}

impl Client {
    fn bucket_name(&self, bucket: Bucket) -> &str {
        match bucket {
            Bucket::Media => &self.media_bucket,
            Bucket::Processing => &self.processing_bucket,
            Bucket::HtmlPackages => &self.html_packages_bucket,
        }
    }
}

impl FileStore for Client {
    async fn get(&self, bucket: Bucket, key: &str) -> anyhow::Result<Vec<u8>> {
        let object = self
            .client
            .get_object()
            .bucket(self.bucket_name(bucket))
            .key(key)
            .send()
            .await
            .context("failed to get object from s3")?;
        let bytes = object
            .body
            .collect()
            .await
            .context("failed to read object from s3")?;
        Ok(bytes.into_bytes().into())
    }

    async fn put(
        &self,
        bucket: Bucket,
        key: &str,
        bytes: Vec<u8>,
        content_type: &str,
    ) -> anyhow::Result<()> {
        self.client
            .put_object()
            .bucket(self.bucket_name(bucket))
            .key(key)
            .content_length(bytes.len() as i64)
            .content_type(content_type)
            .body(ByteStream::from(bytes))
            .send()
            .await
            .context("failed to put object to s3")?;
        Ok(())
    }

    async fn copy(&self, bucket: Bucket, from: &str, to: &str) -> anyhow::Result<()> {
        let bucket = self.bucket_name(bucket);
        let source = utf8_percent_encode(from, COPY_SOURCE);
        self.client
            .copy_object()
            .bucket(bucket)
            .copy_source(format!("{bucket}/{source}"))
            .key(to)
            // An uploader can add headers, such as an encoding that changes what a reader gets.
            .metadata_directive(MetadataDirective::Replace)
            .content_type("application/octet-stream")
            .send()
            .await
            .context("failed to copy object in s3")?;
        Ok(())
    }

    async fn presign_put(
        &self,
        bucket: Bucket,
        key: &str,
        size: u64,
        expires: Duration,
    ) -> anyhow::Result<String> {
        let presigned = self
            .client
            .put_object()
            .bucket(self.bucket_name(bucket))
            .key(key)
            .content_length(i64::try_from(size)?)
            .presigned(PresigningConfig::expires_in(expires)?)
            .await
            .context("failed to presign an upload")?;
        Ok(presigned.uri().to_owned())
    }

    async fn size(&self, bucket: Bucket, key: &str) -> anyhow::Result<u64> {
        let head = self
            .client
            .head_object()
            .bucket(self.bucket_name(bucket))
            .key(key)
            .send()
            .await
            .context("failed to head object in s3")?;
        let len = head.content_length().context("s3 sent no content length")?;
        Ok(u64::try_from(len)?)
    }

    async fn get_prefix(&self, bucket: Bucket, key: &str, len: u64) -> anyhow::Result<Vec<u8>> {
        let object = self
            .client
            .get_object()
            .bucket(self.bucket_name(bucket))
            .key(key)
            .range(format!("bytes=0-{}", len.saturating_sub(1)))
            .send()
            .await
            .context("failed to get object range from s3")?;
        let bytes = object
            .body
            .collect()
            .await
            .context("failed to read object range from s3")?;
        Ok(bytes.into_bytes().into())
    }

    async fn delete(&self, bucket: Bucket, key: &str) -> anyhow::Result<()> {
        let deleted = self
            .client
            .delete_object()
            .bucket(self.bucket_name(bucket))
            .key(key)
            .send()
            .await;
        match deleted {
            // Google Cloud Storage says so when there is nothing to delete; S3 doesn't.
            Err(err) if err.raw_response().map(|r| r.status().as_u16()) == Some(404) => Ok(()),
            other => other.map(|_| ()).context("failed to delete object from s3"),
        }
    }

    async fn presign_get(
        &self,
        bucket: Bucket,
        key: &str,
        expires: Duration,
        content_disposition: Option<String>,
    ) -> anyhow::Result<String> {
        let mut request = self
            .client
            .get_object()
            .bucket(self.bucket_name(bucket))
            .key(key);
        if let Some(disposition) = content_disposition {
            request = request.response_content_disposition(disposition);
        }
        let presigned = request
            .presigned(PresigningConfig::expires_in(expires)?)
            .await
            .context("failed to presign object")?;
        Ok(presigned.uri().to_owned())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[actix_rt::test]
    async fn an_upload_url_signs_the_size_and_nothing_else_the_browser_would_have_to_send() {
        let client = Client::new(S3Settings {
            endpoint: "http://localhost:9000".into(),
            media_bucket: "media".into(),
            processing_bucket: "processing".into(),
            html_packages_bucket: "html-packages".into(),
            access_key_id: "id".into(),
            secret_access_key: "secret".into(),
        })
        .unwrap();
        let url = client
            .presign_put(
                Bucket::HtmlPackages,
                "uploads/a b.js",
                12,
                Duration::from_secs(60),
            )
            .await
            .unwrap();
        assert!(url.starts_with("http://localhost:9000/html-packages/uploads/a%20b.js?"));
        assert!(
            url.contains("X-Amz-SignedHeaders=content-length%3Bhost&"),
            "{url}"
        );
    }

    /// Storage smoke test against the real buckets (sandbox): put, get, presign (plain and with a
    /// disposition), fetch both URLs, delete; then a read-only get from the media bucket.
    ///
    /// Needs `S3_ENDPOINT`, `S3_BUCKET` (read only here), `S3_PROCESSING_BUCKET`,
    /// `GOOGLE_S3_ACCESS_KEY`, `GOOGLE_S3_ACCESS_SECRET`, and `SMOKE_MEDIA_KEY` (an existing
    /// `media/global/{id}/original.png`). Never writes to the media bucket.
    #[ignore = "needs the sandbox storage keys"]
    #[actix_rt::test]
    async fn storage_smoke() -> anyhow::Result<()> {
        let env = |name: &str| std::env::var(name).map_err(|_| anyhow::anyhow!("{name} not set"));
        let client = Client::new(S3Settings {
            endpoint: env("S3_ENDPOINT")?,
            media_bucket: env("S3_BUCKET")?,
            processing_bucket: env("S3_PROCESSING_BUCKET")?,
            html_packages_bucket: env("S3_PROCESSING_BUCKET")?,
            access_key_id: env("GOOGLE_S3_ACCESS_KEY")?,
            secret_access_key: env("GOOGLE_S3_ACCESS_SECRET")?,
        })?;
        let key = "ai-sessions/_smoke/x.png";
        let bytes = vec![0x89, b'P', b'N', b'G', 1, 2, 3, 4];
        client
            .put(Bucket::Processing, key, bytes.clone(), "image/png")
            .await?;
        assert_eq!(client.get(Bucket::Processing, key).await?, bytes);
        println!("put+get ok");

        let http = reqwest::Client::new();
        let plain = client
            .presign_get(Bucket::Processing, key, Duration::from_secs(600), None)
            .await?;
        let resp = http.get(&plain).send().await?;
        println!("presigned plain: {}", resp.status());
        assert!(resp.status().is_success());
        assert_eq!(resp.bytes().await?.to_vec(), bytes);

        let disposition = r#"attachment; filename="smoke-v1.png""#.to_owned();
        let with = client
            .presign_get(
                Bucket::Processing,
                key,
                Duration::from_secs(600),
                Some(disposition.clone()),
            )
            .await?;
        let resp = http.get(&with).send().await?;
        let header = resp
            .headers()
            .get("content-disposition")
            .map(|v| v.to_str().unwrap_or_default().to_owned());
        println!("presigned disposition: {} {:?}", resp.status(), header);
        assert!(resp.status().is_success());
        assert_eq!(header.as_deref(), Some(disposition.as_str()));

        client.delete(Bucket::Processing, key).await?;
        assert!(client.get(Bucket::Processing, key).await.is_err());
        println!("delete ok");

        let media_key = env("SMOKE_MEDIA_KEY")?;
        let original = client.get(Bucket::Media, &media_key).await?;
        println!("media get ok: {} bytes", original.len());
        assert!(original.starts_with(&[0x89, b'P', b'N', b'G']));
        // a ranged read of the header (GCS sends the whole object's checksum with it)
        let head = client.get_prefix(Bucket::Media, &media_key, 64).await?;
        println!("media header ok: {} bytes", head.len());
        assert_eq!(head.as_slice(), &original[..64]);
        assert!(crate::service::generated_image::png_info(&head).is_some());
        // its size, without reading it
        assert_eq!(
            client.size(Bucket::Media, &media_key).await?,
            original.len() as u64
        );
        println!("media size ok");
        Ok(())
    }
}
