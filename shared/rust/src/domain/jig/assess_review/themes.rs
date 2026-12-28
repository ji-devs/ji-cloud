//! Every Jigzi theme with a category and its English label, shared by the backend (the AI's
//! theme pick) and the frontend (the Assess & Review theme picker). Labels are copied from
//! `frontend/config/themes.json`; a test checks they still match.

use crate::domain::module::body::ThemeId;

/// A theme category in the Assess & Review theme picker.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ThemeCategory {
    /// Holidays
    Holidays,
    /// Jewish life & Israel
    JewishLife,
    /// Seasons & nature
    SeasonsNature,
    /// Fun & adventure
    FunAdventure,
    /// Classroom
    Classroom,
    /// Basics
    Basics,
}

impl ThemeCategory {
    /// Every category, in tab order
    pub const ALL: [Self; 6] = [
        Self::Holidays,
        Self::JewishLife,
        Self::SeasonsNature,
        Self::FunAdventure,
        Self::Classroom,
        Self::Basics,
    ];

    /// The label
    pub const fn label(&self) -> &'static str {
        match self {
            Self::Holidays => "Holidays",
            Self::JewishLife => "Jewish life & Israel",
            Self::SeasonsNature => "Seasons & nature",
            Self::FunAdventure => "Fun & adventure",
            Self::Classroom => "Classroom",
            Self::Basics => "Basics",
        }
    }
}

/// One theme of the table.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct ThemeInfo {
    /// The theme
    pub id: ThemeId,
    /// Its category
    pub category: ThemeCategory,
    /// Its English label (`label.en` in `themes.json`)
    pub label_en: &'static str,
    /// Pro theme
    pub premium: bool,
}

impl ThemeInfo {
    /// The kebab-case id used in `themes.json` and in URLs
    pub fn str_id(&self) -> &'static str {
        self.id.into()
    }
}

/// Every theme, once.
#[rustfmt::skip]
pub const THEMES: [ThemeInfo; 72] = [
    ThemeInfo { id: ThemeId::Blank, category: ThemeCategory::Basics, label_en: "Blank", premium: false },
    ThemeInfo { id: ThemeId::Jigzi, category: ThemeCategory::Basics, label_en: "Mellow Yellow", premium: false },
    ThemeInfo { id: ThemeId::JigziGreen, category: ThemeCategory::Basics, label_en: "Green Bean", premium: false },
    ThemeInfo { id: ThemeId::JigziBlue, category: ThemeCategory::Basics, label_en: "True Blue", premium: false },
    ThemeInfo { id: ThemeId::JigziRed, category: ThemeCategory::Basics, label_en: "Ruby Red", premium: false },
    ThemeInfo { id: ThemeId::Chalkboard, category: ThemeCategory::Classroom, label_en: "Chalkboard", premium: false },
    ThemeInfo { id: ThemeId::Iml, category: ThemeCategory::JewishLife, label_en: "Ivrit Misaviv La'Olam", premium: false },
    ThemeInfo { id: ThemeId::HebrewReading, category: ThemeCategory::JewishLife, label_en: "Hebrew Reading", premium: false },
    ThemeInfo { id: ThemeId::MyNotebook, category: ThemeCategory::Classroom, label_en: "My Notebook", premium: true },
    ThemeInfo { id: ThemeId::BackToSchool, category: ThemeCategory::Classroom, label_en: "Class Doodles", premium: false },
    ThemeInfo { id: ThemeId::BackToSchoolYouth, category: ThemeCategory::Classroom, label_en: "Back to School", premium: false },
    ThemeInfo { id: ThemeId::MyWorkspace, category: ThemeCategory::Classroom, label_en: "My Desktop", premium: false },
    ThemeInfo { id: ThemeId::Comix, category: ThemeCategory::FunAdventure, label_en: "Comic Book", premium: true },
    ThemeInfo { id: ThemeId::Surreal, category: ThemeCategory::FunAdventure, label_en: "Cloud 9", premium: true },
    ThemeInfo { id: ThemeId::Abstract, category: ThemeCategory::FunAdventure, label_en: "3D Purple", premium: true },
    ThemeInfo { id: ThemeId::Denim, category: ThemeCategory::Basics, label_en: "Denim Days", premium: false },
    ThemeInfo { id: ThemeId::HappyBrush, category: ThemeCategory::Basics, label_en: "Happy Vibes", premium: false },
    ThemeInfo { id: ThemeId::Graffiti, category: ThemeCategory::FunAdventure, label_en: "Graffiti", premium: true },
    ThemeInfo { id: ThemeId::JewishText, category: ThemeCategory::JewishLife, label_en: "Torah Kids", premium: false },
    ThemeInfo { id: ThemeId::NumberGames, category: ThemeCategory::Classroom, label_en: "Number Games", premium: false },
    ThemeInfo { id: ThemeId::WonderLab, category: ThemeCategory::Classroom, label_en: "Wonder Lab", premium: false },
    ThemeInfo { id: ThemeId::ShabbatShalom, category: ThemeCategory::JewishLife, label_en: "Shabbat Shalom", premium: true },
    ThemeInfo { id: ThemeId::RoshHashana, category: ThemeCategory::Holidays, label_en: "Rosh Hashana", premium: true },
    ThemeInfo { id: ThemeId::RoshHashanah, category: ThemeCategory::Holidays, label_en: "Honeycomb", premium: false },
    ThemeInfo { id: ThemeId::AppleWithHoney, category: ThemeCategory::Holidays, label_en: "Apples & honey", premium: true },
    ThemeInfo { id: ThemeId::Pomegranate, category: ThemeCategory::Holidays, label_en: "Happy New Year", premium: true },
    ThemeInfo { id: ThemeId::YomKippur, category: ThemeCategory::Holidays, label_en: "Yom Kippur", premium: false },
    ThemeInfo { id: ThemeId::HappySukkot, category: ThemeCategory::Holidays, label_en: "Arba Minim", premium: false },
    ThemeInfo { id: ThemeId::Sukkot, category: ThemeCategory::Holidays, label_en: "Sukkot", premium: true },
    ThemeInfo { id: ThemeId::TuBishvat, category: ThemeCategory::Holidays, label_en: "Farmland Fun", premium: false },
    ThemeInfo { id: ThemeId::IlluminatingHanukkah, category: ThemeCategory::Holidays, label_en: "My Menorah", premium: true },
    ThemeInfo { id: ThemeId::Chanukah, category: ThemeCategory::Holidays, label_en: "Chanukah", premium: true },
    ThemeInfo { id: ThemeId::ChanukahLights, category: ThemeCategory::Holidays, label_en: "Festival of Lights", premium: true },
    ThemeInfo { id: ThemeId::Purim, category: ThemeCategory::Holidays, label_en: "Happy Purim", premium: true },
    ThemeInfo { id: ThemeId::PurimFeast, category: ThemeCategory::Holidays, label_en: "Carnival", premium: true },
    ThemeInfo { id: ThemeId::PurimSweets, category: ThemeCategory::Holidays, label_en: "Treats & Sweets", premium: true },
    ThemeInfo { id: ThemeId::HappyPassover, category: ThemeCategory::Holidays, label_en: "Floral Passover", premium: false },
    ThemeInfo { id: ThemeId::PassoveMatza, category: ThemeCategory::Holidays, label_en: "Matzah & Maror", premium: true },
    ThemeInfo { id: ThemeId::PassoverSeder, category: ThemeCategory::Holidays, label_en: "Passover Seder", premium: true },
    ThemeInfo { id: ThemeId::LagBaOmer, category: ThemeCategory::Holidays, label_en: "Lag Ba'Omer", premium: true },
    ThemeInfo { id: ThemeId::HappyShavuot, category: ThemeCategory::Holidays, label_en: "Wheat Fields", premium: false },
    ThemeInfo { id: ThemeId::ShavuotDishes, category: ThemeCategory::Holidays, label_en: "Dairy Delights", premium: true },
    ThemeInfo { id: ThemeId::ShavuotFields, category: ThemeCategory::Holidays, label_en: "Shavuot", premium: true },
    ThemeInfo { id: ThemeId::OurIsrael, category: ThemeCategory::JewishLife, label_en: "My Israel", premium: false },
    ThemeInfo { id: ThemeId::Israel, category: ThemeCategory::Holidays, label_en: "Yom Ha'Atzmaut", premium: true },
    ThemeInfo { id: ThemeId::JerusalemCity, category: ThemeCategory::JewishLife, label_en: "My Jerusalem", premium: false },
    ThemeInfo { id: ThemeId::JerusalemWall, category: ThemeCategory::JewishLife, label_en: "Western Wall", premium: true },
    ThemeInfo { id: ThemeId::NoahsArk, category: ThemeCategory::JewishLife, label_en: "Noah's Ark", premium: false },
    ThemeInfo { id: ThemeId::GardenOfEden, category: ThemeCategory::JewishLife, label_en: "Garden of Eden", premium: true },
    ThemeInfo { id: ThemeId::JewishStories, category: ThemeCategory::JewishLife, label_en: "Jewish Stories", premium: true },
    ThemeInfo { id: ThemeId::LovelySpring, category: ThemeCategory::SeasonsNature, label_en: "Lemon Mint", premium: true },
    ThemeInfo { id: ThemeId::Spring, category: ThemeCategory::SeasonsNature, label_en: "Springtime", premium: true },
    ThemeInfo { id: ThemeId::Flowers, category: ThemeCategory::SeasonsNature, label_en: "Origami Flowers", premium: false },
    ThemeInfo { id: ThemeId::Nature, category: ThemeCategory::SeasonsNature, label_en: "Discover Nature", premium: true },
    ThemeInfo { id: ThemeId::SillyMonsters, category: ThemeCategory::FunAdventure, label_en: "Silly Monsters", premium: true },
    ThemeInfo { id: ThemeId::DinoGames, category: ThemeCategory::FunAdventure, label_en: "Dino Games", premium: true },
    ThemeInfo { id: ThemeId::WatermelonSummer, category: ThemeCategory::SeasonsNature, label_en: "Watermelon", premium: true },
    ThemeInfo { id: ThemeId::SummerPool, category: ThemeCategory::SeasonsNature, label_en: "Flip Flop Summer", premium: true },
    ThemeInfo { id: ThemeId::ExcitingFall, category: ThemeCategory::SeasonsNature, label_en: "Urban Fall", premium: false },
    ThemeInfo { id: ThemeId::Autumn, category: ThemeCategory::SeasonsNature, label_en: "Autumn Leaves", premium: true },
    ThemeInfo { id: ThemeId::WinterSnow, category: ThemeCategory::SeasonsNature, label_en: "Winter Wonder", premium: true },
    ThemeInfo { id: ThemeId::IceAge, category: ThemeCategory::SeasonsNature, label_en: "Ice Age", premium: true },
    ThemeInfo { id: ThemeId::LostInSpace, category: ThemeCategory::FunAdventure, label_en: "Starstruck", premium: true },
    ThemeInfo { id: ThemeId::Space, category: ThemeCategory::FunAdventure, label_en: "Space Explorer", premium: true },
    ThemeInfo { id: ThemeId::Camping, category: ThemeCategory::SeasonsNature, label_en: "Campfire Stories", premium: true },
    ThemeInfo { id: ThemeId::HappyBirthday, category: ThemeCategory::FunAdventure, label_en: "Happy Birthday", premium: true },
    ThemeInfo { id: ThemeId::Valentine, category: ThemeCategory::FunAdventure, label_en: "Origami Hearts", premium: true },
    ThemeInfo { id: ThemeId::Jungle, category: ThemeCategory::SeasonsNature, label_en: "Jungle Tales", premium: false },
    ThemeInfo { id: ThemeId::OurPlanet, category: ThemeCategory::SeasonsNature, label_en: "Go Green", premium: true },
    ThemeInfo { id: ThemeId::Theater, category: ThemeCategory::FunAdventure, label_en: "Drama Theater", premium: true },
    ThemeInfo { id: ThemeId::Sport, category: ThemeCategory::FunAdventure, label_en: "Sports Game", premium: true },
    ThemeInfo { id: ThemeId::Travel, category: ThemeCategory::FunAdventure, label_en: "Go Travel", premium: true },
];

/// The table row of a theme
pub fn theme_info(id: ThemeId) -> &'static ThemeInfo {
    THEMES
        .iter()
        .find(|info| info.id == id)
        .expect("every theme is in the table")
}

/// Find a theme by its kebab-case id
pub fn theme_by_str_id(id: &str) -> Option<ThemeId> {
    let id = id.trim();
    THEMES
        .iter()
        .find(|info| info.str_id() == id)
        .map(|info| info.id)
}

#[cfg(test)]
mod tests {
    use super::*;
    use strum::IntoEnumIterator;

    #[test]
    fn every_theme_once() {
        for theme in ThemeId::iter() {
            assert_eq!(
                THEMES.iter().filter(|info| info.id == theme).count(),
                1,
                "{theme:?}"
            );
        }
        assert_eq!(ThemeId::iter().count(), THEMES.len());
    }

    #[test]
    fn labels_match_themes_json() {
        let json: serde_json::Value = serde_json::from_str(include_str!(
            "../../../../../../frontend/config/themes.json"
        ))
        .unwrap();
        for info in THEMES.iter() {
            let entry = &json[info.str_id()];
            assert_eq!(
                entry["label"]["en"].as_str(),
                Some(info.label_en),
                "{}",
                info.str_id()
            );
            assert_eq!(
                entry["premium"].as_bool().unwrap_or(false),
                info.premium,
                "{}",
                info.str_id()
            );
        }
        assert_eq!(json.as_object().unwrap().len(), THEMES.len());
    }

    #[test]
    fn find_by_id() {
        assert_eq!(
            theme_by_str_id("illuminating-hanukkah"),
            Some(ThemeId::IlluminatingHanukkah)
        );
        assert_eq!(theme_by_str_id("valentine_s-day"), Some(ThemeId::Valentine));
        assert_eq!(theme_by_str_id("nope"), None);
    }
}
