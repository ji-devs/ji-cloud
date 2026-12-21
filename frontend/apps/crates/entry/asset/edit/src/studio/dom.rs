use components::page_header::{PageHeader, PageHeaderConfig, PageLinks};
use dominator::{events, html, on_click_go_to_url, Dom};
use futures_signals::signal::SignalExt;
use utils::{
    asset,
    init::user::with_user,
    paywall,
    routes::{AssetRoute, HomeRoute, Route},
};

pub fn render_studio() -> Dom {
    html!("asset-edit-studio", {
        // E2: the AI Creator card
        .child_signal(utils::ai_creator::show_entry_points_signal().map(|show| show.then(|| {
            html!("ai-creator-studio-card", {
                .prop("slot", "ai-creator")
                .event(|_: AiCreatorOpen| utils::ai_creator::open())
                .event(|_: AiCreatorGallery| Route::Asset(AssetRoute::JigGallery).go_to())
            })
        })))
        .children(&mut [
            PageHeader::new(PageHeaderConfig {
                slot: Some("header"),
                active_page: Some(PageLinks::Create),
                ..Default::default()
            }).render(),
            html!("button-rect", {
                .prop("slot", "jig-create")
                .prop("color", "red")
                .prop("kind", "filled")
                .prop("size", "regular")
                .event(|_: events::Click| {
                    let jig_count = with_user(|user| user.total_jig_count).unwrap_or(0);
                    if !paywall::can_create_jig(jig_count) {
                        paywall::dialog_limit(
                            "
                            Wanting to create more than 3 JIGs?
                            Upgrade to Pro to create UNLIMITED JIGs.
                        ",
                        );
                        return;
                    }
                    asset::create_jig();
                })
                .text("Create a JIG")
            }),
            html!("button-rect", {
                .prop("slot", "jig-gallery")
                .prop("color", "blue")
                .prop("kind", "text")
                .prop("size", "regular")
                .apply(move |dom| on_click_go_to_url!(dom, {
                    Route::Asset(AssetRoute::JigGallery).to_string()
                }))
                .text("My JIGs")
            }),
            html!("p", {
                .prop("slot", "jig-instruction")
                .text("Create a JIG to make a fun lesson to share with your students and track their progress.")
            }),
            html!("button-rect", {
                .prop("slot", "playlist-create")
                .prop("color", "red")
                .prop("kind", "filled")
                .prop("size", "regular")
                .event(|_: events::Click| {
                    let playlist_count = with_user(|user| user.playlist_count).unwrap_or(0);
                    if !paywall::can_create_playlist(playlist_count) {
                        paywall::dialog_limit(
                            "
                            Wanting to create a playlist?
                            Upgrade now to create UNLIMITED playlists.
                        ",
                        );
                        return;
                    }
                    asset::create_playlist();
                })
                .text("Create a Playlist")
            }),
            html!("button-rect", {
                .prop("slot", "playlist-gallery")
                .prop("color", "blue")
                .prop("kind", "text")
                .prop("size", "regular")
                .apply(move |dom| on_click_go_to_url!(dom, {
                    Route::Asset(AssetRoute::PlaylistGallery).to_string()
                }))
                .text("My Playlists")
            }),
            html!("p", {
                .prop("slot", "playlist-instruction")
                .text("Create a playlist by linking multiple JIGs to guide your students on a learning path.")
            }),
            html!("button-rect", {
                .prop("slot", "resource-create")
                .prop("color", "red")
                .prop("kind", "filled")
                .prop("size", "regular")
                .event(|_: events::Click| {
                    let resource_count = with_user(|user| user.resource_count).unwrap_or(0);
                    if !paywall::can_create_resource(resource_count) {
                        paywall::dialog_limit(
                            "
                            Wanting to create more resources?
                            Upgrade now to create UNLIMITED resources.
                        ",
                        );
                        return;
                    }
                    asset::create_resource();
                })
                .text("Add a Resource")
            }),
            html!("button-rect", {
                .prop("slot", "resource-gallery")
                .prop("color", "blue")
                .prop("kind", "text")
                .prop("size", "regular")
                .apply(move |dom| on_click_go_to_url!(dom, {
                    Route::Asset(AssetRoute::ResourceGallery).to_string()
                }))
                .text("My Resources")
            }),
            html!("p", {
                .prop("slot", "resource-instruction")
                .text("Upload your lesson plans, worksheets, activity ideas, etc. for other teachers to use.")
            }),
            html!("button-rect", {
                .prop("slot", "course-create")
                .prop("color", "red")
                .prop("kind", "filled")
                .prop("size", "regular")
                .event(|_: events::Click| {
                    asset::create_course();
                })
                .text("Create a Course")
            }),
            // html!("button-rect", {
            //     .prop("slot", "course-gallery")
            //     .prop("color", "blue")
            //     .prop("kind", "text")
            //     .prop("size", "regular")
            //     .apply(move |dom| on_click_go_to_url!(dom, {
            //         Route::Asset(AssetRoute::CourseGallery).to_string()
            //     }))
            //     .text("My Courses")
            // }),
            // html!("p", {
            //     .prop("slot", "course-instruction")
            //     .text("Upload videos and add other resources to create a course for older students in our content section or professional development in our community.")
            // }),
            html!("button-rect", {
                .prop("slot", "help")
                .prop("kind", "outline")
                .prop("size", "regular")
                .prop("color", "white")
                .style("margin-left", "12rem")
                .prop("href", Route::Home(HomeRoute::Help).to_string())
                .text("Help")
            }),
        ])
    })
}

mod ai_creator_events {
    use wasm_bindgen::JsValue;
    dominator_helpers::make_custom_event!(AiCreatorOpen, "open");
    dominator_helpers::make_custom_event!(AiCreatorGallery, "gallery");
}
use ai_creator_events::{AiCreatorGallery, AiCreatorOpen};
