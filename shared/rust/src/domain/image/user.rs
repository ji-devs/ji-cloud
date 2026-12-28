//! Types for user image library.

use crate::{
    api::endpoints::PathPart,
    domain::{
        circle::CircleId,
        course::CourseId,
        jig::JigId,
        module::{ModuleId, ModuleKind},
        playlist::PlaylistId,
        resource::ResourceId,
    },
};
use macros::make_path_parts;
use serde::{Deserialize, Serialize};

use super::{ImageFileKind, ImageId, ImageSize};

make_path_parts!(UserImageGetPath => "/v1/user/me/image/{}" => ImageId);

make_path_parts!(UserImageCreatePath => "/v1/user/me/image");

/// Request for creating a user image profile
#[derive(Serialize, Deserialize, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct UserImageCreateRequest {
    /// The size of the image. Most relevant for uploading user profile images
    pub size: ImageSize,

    /// Whether it is for a whole board, which needs the size `Canvas`. Sent along with the size `Sticker`,
    /// as an API from before this field stretches a `Canvas` image to the shape of the board.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub background: Option<bool>,

    /// The name of the file, to find it by
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub name: Option<String>,
}

make_path_parts!(UserImageListPath => "/v1/user/me/image");

/// Most pictures in one answer of the list
pub const USER_IMAGES_PER_PAGE: u32 = 60;

/// Which of the user's pictures to list. All fields are optional.
#[derive(Serialize, Deserialize, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct UserImageListQuery {
    /// Only pictures of this size. Without it, all but profile pictures.
    #[serde(skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub kind: Option<ImageSize>,

    /// Words of the file's name, or of what an AI was asked to draw
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub q: Option<String>,

    /// The last picture of the answer before, to go on after it
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub after: Option<ImageId>,
}

/// Response for listing.
#[derive(Serialize, Deserialize, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct UserImageListResponse {
    /// The pictures, newest first.
    pub images: Vec<UserImageResponse>,
    /// Whether there are more after the last one.
    #[serde(default)]
    pub has_more: bool,
}

/// Response for getting a single image.
#[derive(Serialize, Deserialize, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct UserImageResponse {
    /// The image metadata.
    pub metadata: UserImage,
}

/// Over the wire representation of an image's metadata.
#[derive(Serialize, Deserialize, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct UserImage {
    /// The image's ID.
    pub id: ImageId,
    /// The image size
    pub size: ImageSize,
    /// Whether it moves
    pub kind: ImageFileKind,
    /// The name of the uploaded file, or what an AI was asked to draw. Can be empty.
    pub name: String,
}

make_path_parts!(UserImageUploadPath => "/v1/user/me/image/{}/raw" => ImageId);

make_path_parts!(UserImageDeletePath => "/v1/user/me/image/{}" => ImageId);

make_path_parts!(UserImageUsesPath => "/v1/user/me/image/{}/uses" => ImageId);

/// Where one of the user's pictures is used. It can only be deleted when that's nowhere.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct UserImageUsesResponse {
    /// In what is the user's own.
    pub uses: Vec<UserImageUse>,
    /// How many JIGs and other things of other people use it, such as copies of the user's JIG.
    pub used_by_others: u32,
}

/// One place where a picture is used.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct UserImageUse {
    /// Where
    pub place: UserImagePlace,
    /// The name of the JIG, course and so on. Empty for a profile.
    pub name: String,
    /// The published version still uses it, and the draft doesn't any more.
    pub is_published_only: bool,
}

/// What uses a picture.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub enum UserImagePlace {
    /// An activity of a JIG, or its cover
    Activity(UserImageActivity),
    /// A file that comes with a JIG
    Jig(JigId),
    /// The cover, a unit or a file of a course
    Course(CourseId),
    /// The cover or a file of a playlist
    Playlist(PlaylistId),
    /// The cover or the file of a resource
    Resource(ResourceId),
    /// The picture of a circle
    Circle(CircleId),
    /// The user's profile picture
    Profile,
    /// The picture of the user's school
    School,
}

/// An activity that uses a picture.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct UserImageActivity {
    /// The JIG
    pub jig_id: JigId,
    /// The activity
    pub module_id: ModuleId,
    /// Its type
    pub kind: ModuleKind,
    /// Its place in the JIG. The cover is 0.
    pub index: u16,
}
