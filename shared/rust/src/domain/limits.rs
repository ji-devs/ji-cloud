//! The limits that admins set: how much, how large and how often.
//!
//! This is the one list of them, with the value that each has until an admin changes it, and the
//! lowest and highest that an admin can choose. Admins change them at Admin → Limits. Nothing else
//! may repeat these numbers: the API reads them with `db::limits`, and the frontend and the MCP
//! server ask for them with [`LimitsPath`].
//!
//! What only a programmer should change stays a constant beside the code it guards, such as how
//! many words fit in a puzzle.

use macros::make_path_parts;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use strum_macros::IntoStaticStr;

/// A limit that admins set. Its name in JSON is also its name in the table: never change one, or
/// what admins chose is forgotten.
///
/// Sizes are in megabytes (of 1024 × 1024 bytes). "A day" is the last 24 hours.
#[derive(
    Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq, Hash, PartialOrd, Ord, IntoStaticStr,
)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
#[strum(serialize_all = "camelCase")]
pub enum LimitName {
    /// Pictures made for one person in a day, after which AI apps can have no more made. Those
    /// made in the editor count too.
    AppImagesPerDay,
    /// New pictures of one person in a day, wherever they came from, after which AI apps can
    /// upload no more
    AppUploadsPerDay,
    /// Sound files that AI apps can upload for one person in a day
    AppSoundsPerDay,
    /// Activities in a JIG, after which AI apps can add no more
    AppActivities,
    /// Files and links for the teacher in a JIG that an AI app changes
    AppResources,

    /// Largest picture
    PictureMb,
    /// Largest sound file
    SoundMb,
    /// Largest PDF
    PdfMb,
    /// Largest animation. A picture from a web address can be as large, because what it is shows
    /// only once it's here.
    AnimationMb,
    /// Largest file in the site's upload boxes: for the teacher, course units, sound, and the
    /// pictures of people, circles and schools
    UploadBoxMb,

    /// Files in one Custom Activity
    PackageFiles,
    /// Largest file in a Custom Activity
    PackageFileMb,
    /// All the files of a Custom Activity together, or its zip
    PackageMb,
    /// The code and text of a Custom Activity, which the check reads in full
    PackageTextMb,
    /// Custom Activities that one person can upload in a day, and as many sources
    PackageUploadsPerDay,
    /// What the checks of one person's Custom Activities may cost in a day, in dollars
    PackageUserDollarsPerDay,
    /// What the checks of everybody's Custom Activities may cost in a day, in dollars
    PackageTotalDollarsPerDay,

    /// Times that one person can use "Generate with AI" in a day
    ImagesPerDay,
    /// What everybody's pictures from "Generate with AI" may cost in a day, in dollars
    ImagesTotalDollarsPerDay,

    /// JIGs of somebody without the Pro plan
    JigsWithoutPro,
    /// Resources of somebody on the Basic plan
    ResourcesOnBasic,
    /// JIGs that somebody on the Free plan can play in a day
    PlaysPerDayOnFree,
    /// JIGs that somebody can play without an account
    PlaysWithoutAccount,

    /// Messages of one person to the AI Creator in an hour
    CreatorMessagesPerHour,
    /// JIGs that the AI Creator builds for one person in an hour
    CreatorBuildsPerHour,
    /// Files and web pages that one person gives the AI Creator in an hour
    CreatorSourcesPerHour,
    /// Files and web pages for one JIG
    CreatorSourcesPerJig,
    /// Largest file or web page for the AI Creator
    CreatorSourceMb,
    /// All the PDFs for one JIG together
    CreatorPdfsMb,

    /// Times that one person can ask for words and clues in Word Puzzles in an hour
    WordPuzzlesSuggestionsPerHour,
    /// Times that one person can ask what to say in Say It in an hour
    SayItSuggestionsPerHour,
    /// Recordings of one network that Say It listens to in an hour
    SayItNetworkPerHour,
    /// Recordings of everybody that Say It listens to in an hour
    SayItTotalPerHour,
    /// Largest recording that Say It listens to
    SayItRecordingMb,

    /// Students in one class
    ClassStudents,
    /// Largest picture from a student
    StudentPictureMb,
    /// Largest recording from a student
    StudentRecordingMb,
    /// Longest recording of a student
    StudentRecordingSeconds,
    /// Pictures and recordings that one student can keep
    StudentFiles,

    /// How long a JIG code works
    JigCodeDays,

    /// Wrong passwords of a student, after which they have to wait
    StudentPasswordTries,
    /// How long they have to wait
    StudentPasswordWaitMinutes,
    /// Wrong codes and passwords from one network in 15 minutes, after which it has to wait
    StudentNetworkMisses,
    /// How long a student stays signed in without doing anything
    StudentIdleMinutes,
    /// How long a student stays signed in, whatever they do
    StudentSignedInHours,
}

/// The values that a limit can have.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct LimitRule {
    /// Until an admin changes it; `None` for no limit
    pub default: Option<u32>,
    /// The lowest that an admin can choose
    pub lowest: u32,
    /// The highest that an admin can choose, which is what the servers can take
    pub highest: u32,
    /// Whether an admin can also choose to have no limit
    pub can_be_unlimited: bool,
}

const fn rule(default: u32, lowest: u32, highest: u32) -> LimitRule {
    LimitRule {
        default: Some(default),
        lowest,
        highest,
        can_be_unlimited: false,
    }
}

const fn or_unlimited(default: Option<u32>, highest: u32) -> LimitRule {
    LimitRule {
        default,
        lowest: 0,
        highest,
        can_be_unlimited: true,
    }
}

impl LimitName {
    /// Every limit, in the order admins see them
    pub const ALL: [Self; 45] = [
        Self::AppImagesPerDay,
        Self::AppUploadsPerDay,
        Self::AppSoundsPerDay,
        Self::AppActivities,
        Self::AppResources,
        Self::PictureMb,
        Self::SoundMb,
        Self::PdfMb,
        Self::AnimationMb,
        Self::UploadBoxMb,
        Self::PackageFiles,
        Self::PackageFileMb,
        Self::PackageMb,
        Self::PackageTextMb,
        Self::PackageUploadsPerDay,
        Self::PackageUserDollarsPerDay,
        Self::PackageTotalDollarsPerDay,
        Self::ImagesPerDay,
        Self::ImagesTotalDollarsPerDay,
        Self::JigsWithoutPro,
        Self::ResourcesOnBasic,
        Self::PlaysPerDayOnFree,
        Self::PlaysWithoutAccount,
        Self::CreatorMessagesPerHour,
        Self::CreatorBuildsPerHour,
        Self::CreatorSourcesPerHour,
        Self::CreatorSourcesPerJig,
        Self::CreatorSourceMb,
        Self::CreatorPdfsMb,
        Self::WordPuzzlesSuggestionsPerHour,
        Self::SayItSuggestionsPerHour,
        Self::SayItNetworkPerHour,
        Self::SayItTotalPerHour,
        Self::SayItRecordingMb,
        Self::ClassStudents,
        Self::StudentPictureMb,
        Self::StudentRecordingMb,
        Self::StudentRecordingSeconds,
        Self::StudentFiles,
        Self::JigCodeDays,
        Self::StudentPasswordTries,
        Self::StudentPasswordWaitMinutes,
        Self::StudentNetworkMisses,
        Self::StudentIdleMinutes,
        Self::StudentSignedInHours,
    ];

    /// The values it can have. Google's front door refuses an upload of more than 32 MB before it
    /// reaches the API, so files that go through the API can't be larger than 30 MB.
    #[must_use]
    pub const fn rule(self) -> LimitRule {
        match self {
            Self::AppImagesPerDay => rule(40, 0, 1_000),
            Self::AppUploadsPerDay | Self::AppSoundsPerDay => rule(200, 0, 2_000),
            Self::AppActivities => rule(50, 1, 100),
            Self::AppResources => rule(30, 0, 100),

            Self::PictureMb | Self::SoundMb => rule(30, 1, 30),
            Self::PdfMb => rule(10, 1, 30),
            Self::AnimationMb => rule(40, 1, 40),
            Self::UploadBoxMb => rule(5, 1, 30),

            // The list of names has to fit in one request (`JSON_BODY_LIMIT`)
            Self::PackageFiles => rule(500, 1, 1_000),
            // Fastly, which gives them out, can't hold more than 20 MB in one piece
            Self::PackageFileMb => rule(10, 1, 20),
            // The check holds them in the API's memory, and five checks can run at once
            Self::PackageMb => rule(50, 1, 50),
            // The check has four minutes
            Self::PackageTextMb => rule(3, 1, 5),
            Self::PackageUploadsPerDay => or_unlimited(None, 100_000),
            Self::PackageUserDollarsPerDay => rule(5, 0, 10_000),
            Self::PackageTotalDollarsPerDay => rule(50, 0, 10_000),

            Self::ImagesPerDay => or_unlimited(Some(25), 10_000),
            Self::ImagesTotalDollarsPerDay => rule(50, 0, 10_000),

            Self::JigsWithoutPro | Self::ResourcesOnBasic => rule(3, 0, 1_000),
            Self::PlaysPerDayOnFree => rule(5, 0, 1_000),
            Self::PlaysWithoutAccount => rule(2, 0, 1_000),

            Self::CreatorMessagesPerHour => rule(60, 0, 600),
            Self::CreatorBuildsPerHour => rule(5, 0, 60),
            Self::CreatorSourcesPerHour => rule(30, 0, 300),
            Self::CreatorSourcesPerJig => rule(5, 0, 10),
            // Claude takes 32 MB in a request, and files grow by a third on the way
            Self::CreatorSourceMb => rule(5, 1, 20),
            Self::CreatorPdfsMb => rule(10, 1, 20),

            Self::WordPuzzlesSuggestionsPerHour | Self::SayItSuggestionsPerHour => rule(30, 0, 300),
            // A whole school is one network: a class of 30 that says 10 words twice makes 600
            Self::SayItNetworkPerHour => rule(3_000, 0, 20_000),
            Self::SayItTotalPerHour => rule(20_000, 0, 50_000),
            // Google takes 10 MB in a request, and recordings grow by a third on the way
            Self::SayItRecordingMb => rule(1, 1, 7),

            // A class can hand out 9,000 passwords, and its page shows every student
            Self::ClassStudents => rule(200, 1, 500),
            // The studio makes pictures smaller before it sends them, so this is generous
            Self::StudentPictureMb => rule(10, 1, 30),
            // A minute is well under half of 3 MB
            Self::StudentRecordingMb => rule(3, 1, 10),
            Self::StudentRecordingSeconds => rule(60, 5, 300),
            // Far more than a year of JIGs needs. It stops one student from filling the storage.
            Self::StudentFiles => rule(500, 0, 5_000),

            // There are only a million codes, and class codes are among them
            Self::JigCodeDays => rule(365, 1, 365),

            // These guard the accounts of children: too low locks a school out, and too high lets
            // somebody guess passwords
            Self::StudentPasswordTries => rule(5, 3, 10),
            Self::StudentPasswordWaitMinutes => rule(1, 1, 60),
            // Generous, because a whole school can share one address. At its highest, guessing one
            // student's password from one network takes hours of tries
            Self::StudentNetworkMisses => rule(100, 50, 300),
            Self::StudentIdleMinutes => rule(60, 20, 480),
            Self::StudentSignedInHours => rule(8, 1, 24),
        }
    }

    /// Whether everybody may know it: what the site or an AI app says, or checks before it sends
    /// something. The others are guards, or about money.
    #[must_use]
    pub const fn is_public(self) -> bool {
        matches!(
            self,
            Self::AppActivities
                | Self::AppResources
                | Self::PictureMb
                | Self::SoundMb
                | Self::PdfMb
                | Self::AnimationMb
                | Self::UploadBoxMb
                | Self::PackageFiles
                | Self::PackageFileMb
                | Self::PackageMb
                | Self::PackageTextMb
                | Self::JigsWithoutPro
                | Self::ResourcesOnBasic
                | Self::PlaysPerDayOnFree
                | Self::PlaysWithoutAccount
                | Self::CreatorSourcesPerJig
                | Self::CreatorSourceMb
                | Self::CreatorPdfsMb
                | Self::ClassStudents
                | Self::StudentRecordingSeconds
                | Self::StudentIdleMinutes
        )
    }

    /// Whether an admin can choose this value; `None` is no limit.
    #[must_use]
    pub const fn allows(self, value: Option<u32>) -> bool {
        let rule = self.rule();
        match value {
            None => rule.can_be_unlimited,
            Some(value) => rule.lowest <= value && value <= rule.highest,
        }
    }
}

make_path_parts!(LimitsPath => "/v1/limits");

/// The limits that everybody may know ([`LimitName::is_public`]), as they are now.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct LimitsResponse {
    /// Each of them. An API that is older or newer has fewer or more.
    pub limits: BTreeMap<LimitName, u32>,
}

make_path_parts!(AdminLimitsPath => "/v1/admin/limits");

/// A limit, and what an admin can make it.
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AdminLimit {
    /// Which one
    pub name: LimitName,
    /// What it is now; `None` for no limit
    pub value: Option<u32>,
    /// What it is until an admin changes it; `None` for no limit
    pub default: Option<u32>,
    /// The lowest it can be
    pub lowest: u32,
    /// The highest it can be
    pub highest: u32,
    /// Whether there can be no limit
    pub can_be_unlimited: bool,
}

/// Every limit, for admins.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct AdminLimitsResponse {
    /// In the order of [`LimitName::ALL`]
    pub limits: Vec<AdminLimit>,
}

/// A limit that an admin changes.
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct LimitChange {
    /// Which one
    pub name: LimitName,
    /// What it is from now on; `None` for no limit
    pub value: Option<u32>,
}

/// Change some limits. The others stay as they are. All are saved, or none.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct UpdateLimitsRequest {
    /// The ones that change
    pub limits: Vec<LimitChange>,
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;

    #[test]
    fn every_limit_is_in_the_list_once() {
        let names: HashSet<_> = LimitName::ALL.into_iter().collect();
        assert_eq!(names.len(), LimitName::ALL.len());
    }

    #[test]
    fn a_limit_has_the_same_name_in_json_and_in_the_table() {
        for name in LimitName::ALL {
            let key: &str = name.into();
            assert_eq!(serde_json::to_value(name).unwrap(), key);
        }
    }

    #[test]
    fn admins_can_go_back_to_every_default() {
        for name in LimitName::ALL {
            assert!(name.allows(name.rule().default), "{name:?}");
        }
    }

    #[test]
    fn what_everybody_may_know_is_always_a_number() {
        for name in LimitName::ALL {
            assert!(
                !(name.is_public() && name.rule().can_be_unlimited),
                "{name:?}"
            );
        }
    }

    #[test]
    fn nothing_out_of_range_is_allowed() {
        assert!(!LimitName::PictureMb.allows(Some(31)));
        assert!(!LimitName::PictureMb.allows(Some(0)));
        assert!(!LimitName::PictureMb.allows(None));
        assert!(!LimitName::StudentPasswordTries.allows(Some(2)));
        assert!(LimitName::PackageUploadsPerDay.allows(None));
    }
}
