use serde::Deserialize;
use shared::domain::search::{ImageType, WebImageSearchItem, WebImageSearchResponse};
use std::{
    collections::HashMap,
    sync::{LazyLock, Mutex, PoisonError},
    time::{Duration, Instant},
};

const QUERY_TYPE: &str = "image_type";
/// Pixabay allows only a few requests every 10 seconds from a program that doesn't say what it is
pub const USER_AGENT: &str = concat!(env!("CARGO_PKG_NAME"), "/", env!("CARGO_PKG_VERSION"));
/// How long a search is remembered. The pictures' addresses stop working after a day.
const REMEMBER_FOR: Duration = Duration::from_hours(12);
/// The most searches to remember, at about 50 KB each
const MAX_REMEMBERED: usize = 300;

static CLIENT: LazyLock<reqwest::Result<reqwest::Client>> = LazyLock::new(|| {
    reqwest::Client::builder()
        .user_agent(USER_AGENT)
        .timeout(Duration::from_secs(10))
        .build()
});
static REMEMBERED: LazyLock<Mutex<Remembered>> = LazyLock::new(Mutex::default);

/// What was searched for, and the image type
type Search = (String, String);

/// Recent searches, because a class often looks for the same things
#[derive(Default)]
struct Remembered(HashMap<Search, (Instant, Vec<WebImageSearchItem>)>);

impl Remembered {
    fn get(&self, search: &Search, now: Instant) -> Option<Vec<WebImageSearchItem>> {
        self.0
            .get(search)
            .filter(|(at, _)| now.duration_since(*at) < REMEMBER_FOR)
            .map(|(_, images)| images.clone())
    }

    fn add(&mut self, search: Search, images: Vec<WebImageSearchItem>, now: Instant) {
        self.0
            .retain(|_, (at, _)| now.duration_since(*at) < REMEMBER_FOR);
        if self.0.len() >= MAX_REMEMBERED {
            let oldest = self.0.iter().min_by_key(|(_, (at, _))| *at);
            if let Some(oldest) = oldest.map(|(search, _)| search.clone()) {
                self.0.remove(&oldest);
            }
        }
        self.0.insert(search, (now, images));
    }
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Image {
    #[serde(rename(deserialize = "previewURL"))]
    thumbnail_url: url::Url,
    #[serde(rename(deserialize = "largeImageURL"))]
    content_url: url::Url,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ImagesResponse {
    hits: Vec<Image>,
}

pub async fn get_images(
    query: &str,
    image_type: Option<ImageType>,
    key: &str,
) -> anyhow::Result<WebImageSearchResponse> {
    // returns tuple if there is a valid user input,
    // otherwise empty query for image type field
    let image_type: (&str, String) = if let Some(image) = image_type {
        let im_type = match image {
            ImageType::Clipart => ImageType::Clipart.to_str().to_lowercase(),
            ImageType::AnimatedGif => ImageType::AnimatedGif.to_str().to_lowercase(),
            ImageType::Photo => ImageType::Photo.to_str().to_lowercase(),
            ImageType::Line => ImageType::Line.to_str().to_lowercase(),
            ImageType::Transparent => ImageType::Transparent.to_str().to_lowercase(),
            ImageType::All => ImageType::All.to_str().to_lowercase(),
            ImageType::Illustration => ImageType::Illustration.to_str().to_lowercase(),
            ImageType::Vector => ImageType::Vector.to_str().to_lowercase(),
        };

        (QUERY_TYPE, im_type)
    } else {
        ("", "".to_string())
    };

    let search = (query.trim().to_lowercase(), image_type.1.clone());
    let remembered = REMEMBERED
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
        .get(&search, Instant::now());
    if let Some(images) = remembered {
        return Ok(WebImageSearchResponse { images });
    }

    // https://pixabay.com/api/docs/#api_search_images
    let res = CLIENT
        .as_ref()?
        .get("https://pixabay.com/api/")
        .query(&[("q", query)])
        .query(&[image_type])
        .query(&[("safesearch", "true")])
        .query(&[("key", key)])
        .query(&[("per_page", "200")])
        .send()
        .await
        .and_then(reqwest::Response::error_for_status)
        // The address has our key in it, and errors are logged
        .map_err(reqwest::Error::without_url)?
        .json::<ImagesResponse>()
        .await
        .map_err(reqwest::Error::without_url)?;

    let images: Vec<_> = res
        .hits
        .into_iter()
        .map(|it| WebImageSearchItem {
            thumbnail_url: it.thumbnail_url,
            url: it.content_url,
        })
        .collect();
    REMEMBERED
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
        .add(search, images.clone(), Instant::now());

    Ok(WebImageSearchResponse { images })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn search(query: &str) -> Search {
        (query.into(), "all".into())
    }

    #[test]
    fn searches_are_remembered_for_a_while() {
        let (mut remembered, now) = (Remembered::default(), Instant::now());
        remembered.add(search("dog"), vec![], now);
        assert!(remembered.get(&search("dog"), now).is_some());
        assert!(remembered.get(&search("cat"), now).is_none());
        assert!(remembered.get(&search("dog"), now + REMEMBER_FOR).is_none());
    }

    #[test]
    fn the_oldest_search_makes_room() {
        let (mut remembered, now) = (Remembered::default(), Instant::now());
        for i in 0..=MAX_REMEMBERED {
            let at = now + Duration::from_secs(i as u64);
            remembered.add(search(&i.to_string()), vec![], at);
        }
        assert_eq!(remembered.0.len(), MAX_REMEMBERED);
        assert!(remembered.get(&search("0"), now).is_none());
        assert!(remembered.get(&search("1"), now).is_some());
    }

    /// Asks Pixabay itself: `PIXABAY_SEARCH_KEY=… cargo test pixabay -- --ignored`
    #[tokio::test]
    #[ignore = "needs a key and the internet"]
    async fn pixabay_answers_a_whole_class() {
        let key = std::env::var("PIXABAY_SEARCH_KEY").unwrap();
        let words = [
            "dog", "cat", "sun", "moon", "tree", "house", "boat", "apple", "bird", "fish", "Dog ",
            "star",
        ];
        for word in words {
            let found = get_images(word, Some(ImageType::All), &key).await.unwrap();
            assert!(!found.images.is_empty(), "{word}");
        }
        assert_eq!(REMEMBERED.lock().unwrap().0.len(), words.len() - 1);
    }
}
