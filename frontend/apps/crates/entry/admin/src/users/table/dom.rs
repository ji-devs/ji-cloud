use crate::users::editable_user::EditableUser;

use super::state::*;
use components::confirm;
use dominator::{clone, html, with_node, Dom};
use futures_signals::signal::Mutable;
use futures_signals::{map_ref, signal::SignalExt, signal_vec::SignalVecExt};
use shared::domain::billing::{PlanTier, PlanType};
use shared::domain::user::{UserBadge, UserLoginType};
use std::{rc::Rc, str::FromStr};
use strum::IntoEnumIterator;
use utils::{events, init::user::get_user_id, routes::AdminUsersRoute, unwrap::UnwrapJiExt};
use wasm_bindgen_futures::spawn_local;
use web_sys::{HtmlInputElement, HtmlSelectElement};

impl UsersTable {
    pub fn render(self: Rc<Self>) -> Dom {
        let state = self;
        html!("admin-table-user", {
            .child(html!("input-search", {
                .prop("slot", "search")
                .prop("placeholder", "Search...")
                .event(clone!(state => move |e: events::CustomSearch| {
                    state.search_users(e.query());
                }))
            }))
            .child(html!("select" => HtmlSelectElement, {
                .prop("slot", "search")
                .style("margin-left", "10px")
                .style("padding", "4px")
                .with_node!(select => {
                    .children(&mut [
                        html!("option", {
                            .text("All users")
                            .prop("value", "all")
                            .prop_signal("selected", map_ref! {
                                let blocked = state.users_state.blocked_filter.signal(),
                                let flagged = state.users_state.flagged_filter.signal() => {
                                    blocked.is_none() && flagged.is_none()
                                }
                            })
                        }),
                        html!("option", {
                            .text("Active only")
                            .prop("value", "active")
                            .prop_signal("selected", map_ref! {
                                let blocked = state.users_state.blocked_filter.signal(),
                                let flagged = state.users_state.flagged_filter.signal() => {
                                    *blocked == Some(false) && *flagged == Some(false)
                                }
                            })
                        }),
                        html!("option", {
                            .text("Flagged only")
                            .prop("value", "flagged")
                            .prop_signal("selected", state.users_state.flagged_filter.signal().map(|f| f == Some(true)))
                        }),
                        html!("option", {
                            .text("Blocked only")
                            .prop("value", "blocked")
                            .prop_signal("selected", state.users_state.blocked_filter.signal().map(|f| f == Some(true)))
                        }),
                    ])
                    .event(clone!(state, select => move |_: events::Change| {
                        let value = select.value();
                        let (blocked_filter, flagged_filter) = match value.as_str() {
                            "all" => (None, None),
                            "active" => (Some(false), Some(false)),
                            "flagged" => (Some(false), Some(true)),
                            "blocked" => (Some(true), None),
                            _ => (Some(false), Some(false)),
                        };
                        state.users_state.blocked_filter.set(blocked_filter);
                        state.users_state.flagged_filter.set(flagged_filter);
                        state.users_state.active_page.set(0);
                        state.users_state.load_data();
                    }))
                })
            }))
            .child_signal(
                state.search_count().map(|count| {
                    match count {
                        None => None,
                        Some(count) => Some(html!("p", {
                            .prop("slot", "search")
                            .text(&format!("{} users found", count))
                        }))
                    }
                })
            )
            .child(html!("table-pagination-jig", {
                .prop("slot", "controls")
                .child(html!("fa-button", {
                    .prop("slot", "back")
                    .prop("title", "Previous")
                    .prop("icon", "fa-solid fa-chevron-left")
                    .prop_signal("disabled", state.users_state.active_page.signal().map(|active_page| {
                        active_page == 0
                    }))
                    .event(clone!(state => move |_: events::Click| {
                        let active_page = state.users_state.active_page.get();
                        state.users_state.go_to_page(active_page - 1);
                    }))
                }))
                .child(html!("fa-button", {
                    .prop("slot", "next")
                    .prop("title", "Next")
                    .prop("icon", "fa-solid fa-chevron-right")
                    .prop_signal("disabled", map_ref! {
                        let total_pages = state.users_state.total_pages.signal(),
                        let active_page = state.users_state.active_page.signal() => {
                            match total_pages {
                                None => true,
                                Some(total_pages) => {
                                    // active_page is 0 indexed in the code side, so need to add 1 for display
                                    *active_page == total_pages - 1
                                }
                            }
                        }
                    })
                    .event(clone!(state => move |_: events::Click| {
                        let active_page = state.users_state.active_page.get();
                        state.users_state.go_to_page(active_page + 1);
                    }))
                }))
                .child_signal(state.users_state.total_pages.signal().map(clone!(state => move |total_pages| {
                    total_pages.map(|total_pages| {
                        html!("input-select", {
                            .style("width", "150px")
                            .prop_signal("value", state.users_state.active_page.signal().map(|active_page| {
                                format!("{}", active_page + 1)
                            }))
                            .children((0..total_pages).map(|page| {
                                html!("input-select-option", {
                                    .text(&format!("{}", page + 1).to_string())
                                    .prop_signal("selected", state.users_state.active_page.signal().map(clone!(page => move |active_page| {
                                        page == active_page
                                    })))
                                    .event(clone!(state, page => move |evt: events::CustomSelectedChange| {
                                        if evt.selected() {
                                            state.users_state.go_to_page(page);
                                        }
                                    }))
                                })
                            }))
                        })
                    })
                })))
            }))
            .children_signal_vec(state.users_state.users.signal_vec_cloned().map(clone!(state => move |user: Rc<EditableUser>| {
                let user_id = user.id;
                let tier_override_signal = Mutable::new(user.tier_override.map_or("".to_string(), |tier| tier.to_string()));
                let plan_type_signal = Mutable::new(None::<PlanType>);

                let edit_user_email = Mutable::new(false);
                let origin_email = Mutable::new(user.email.get_cloned());

                html!("admin-table-line", {
                    .children(&mut [
                        html!("span", {
                            .text_signal(user.username.signal_cloned())
                            .event(clone!(state => move |_: events::Click| {
                                let route = AdminUsersRoute::User(user_id);
                                state.users_state.navigate_to(route);
                            }))
                        }),
                        html!("span", {
                            .text_signal(user.first_name.signal_cloned())
                        }),
                        html!("span", {
                            .text_signal(user.last_name.signal_cloned())
                        }),
                        html!("span", {
                            .child_signal(edit_user_email.signal_cloned().map(clone!(state, user, edit_user_email => move |edit| {
                                let is_email_login = matches!(user.login_type, UserLoginType::Email);
                                if edit && is_email_login {
                                    Some(html!("div", {
                                        .style("display", "flex")
                                        .style("gap", "3px")
                                        .child(html!("input" => web_sys::HtmlInputElement, {
                                            .with_node!(elem => {
                                                .style("width", "200px")
                                                .style("padding", "4px")
                                                .prop("type", "email")
                                                .prop_signal("value", user.email.signal_cloned())
                                                .event(clone!(user => move |_: events::Input| {
                                                    let value: String = elem.value();
                                                    user.email.set(value);
                                                }))
                                            })
                                        }))
                                        .child(html!("button", {
                                            .text("Save")
                                            .event(clone!(state, user, edit_user_email, origin_email => move |_: events::Click| {
                                                state.save_admin_data(&user);
                                                edit_user_email.set(false);
                                                origin_email.set(user.email.get_cloned());
                                            }))
                                        }))
                                        .child(html!("button", {
                                            .text("x")
                                            .event(clone!(edit_user_email, origin_email, user => move |_: events::Click| {
                                                edit_user_email.set(false);
                                                user.email.set(origin_email.get_cloned());
                                            }))
                                        }))
                                    }))
                                } else {
                                    Some(html!("a", {
                                        .style("cursor", "pointer")
                                        .style("color", "var(--dark-blue-5)")
                                        .text_signal(user.email.signal_cloned())
                                        .event(clone!(edit_user_email => move |e: events::Click| {
                                            e.stop_propagation();
                                            e.prevent_default();
                                            edit_user_email.set(true);
                                        }))
                                    }))
                                }
                            })))
                        }),
                        html!("span", {
                            .text(&user.login_type.to_string())
                        }),
                        html!("span", {
                            .child(html!("fa-button", {
                                .style_signal("color", user.blocked.signal().map(|blocked| {
                                    match blocked {
                                        true => "red",
                                        false => "green",
                                    }
                                }))
                                .prop_signal("icon", user.blocked.signal().map(|blocked| {
                                    match blocked {
                                        true => "fa-solid fa-eye-slash",
                                        false => "fa-solid fa-eye",
                                    }
                                }))
                                .prop_signal("title", user.blocked.signal().map(|blocked| {
                                    match blocked {
                                        true => "Blocked",
                                        false => "Active",
                                    }
                                }))
                                .event(clone!(state, user => move |_: events::Click| {
                                    let mut blocked = user.blocked.lock_mut();
                                    *blocked = !*blocked;
                                    state.save_admin_data(&user);
                                }))
                            }))
                        }),
                        html!("span", {
                            .text(if user.flagged { "Yes" } else { "No" })
                        }),
                        html!("label", {
                            .child(html!("select" => HtmlSelectElement, {
                                .with_node!(select => {
                                    .prop_signal("value", user.badge.signal().map(|badge| {
                                        badge_to_json(badge)
                                    }))
                                    .children(&mut [
                                        html!("option", {
                                            .prop("value", badge_to_json(None))
                                        }),
                                        html!("option", {
                                            .text(&UserBadge::MasterTeacher.display_name())
                                            .prop("value", badge_to_json(Some(UserBadge::MasterTeacher)))
                                        }),
                                        html!("option", {
                                            .text(&UserBadge::JiTeam.display_name())
                                            .prop("value", badge_to_json(Some(UserBadge::JiTeam)))
                                        }),
                                    ])
                                    .event(clone!(state, user, select => move |_: events::Change| {
                                        let value = select.value();
                                        let value = json_to_badge(&value);
                                        user.badge.set(value);

                                        state.save_admin_data(&user);
                                    }))
                                })
                            }))
                        }),
                        html!("span", {
                            .text_signal(user.country.signal_cloned())
                        }),
                        html!("span", {
                            .text_signal(user.state.signal_cloned())
                        }),
                        html!("span", {
                            .text_signal(user.city.signal_cloned())
                        }),
                        html!("span", {
                            .text_signal(user.organization.signal_cloned())
                        }),
                        html!("span", {
                            .text_signal(user.signup_date.signal_cloned())
                        }),
                        html!("span", {
                            .text(&user.last_login.map_or_else(
                                || "-".to_string(),
                                |dt| dt.format("%Y-%m-%d %H:%M").to_string()
                            ))
                        }),
                        html!("span", {
                            .text_signal(user.language.signal_cloned())
                        }),
                        html!("span", {
                            .text(&user.subscription)
                        }),
                    ])
                    .child(html!("label", {
                        .apply_if(user.plan_type.is_some(), clone!(state, user, plan_type_signal => move |dom| {
                            let plan_types = PlanType::iter().filter(|p| {
                                p.can_upgrade_from(&user.plan_type.unwrap())
                            }).map(|p| html!("option", {
                                .text(&p.to_string())
                                .prop("value", p.as_str())
                                .prop_signal("selected", plan_type_signal.signal_cloned().map(move |current| match current {
                                    None => false,
                                    Some(current) => current == p,
                                }))
                            })).collect::<Vec<_>>();

                            if plan_types.is_empty() {
                                dom
                            } else {
                                dom.child(html!("select" => HtmlSelectElement, {
                                    .with_node!(select => {
                                        .child(html!("option", {
                                            .text("")
                                            .prop("value", "")
                                            .prop_signal("selected", plan_type_signal.signal_cloned().map(|p| p.is_none()))
                                        }))
                                        .children(plan_types)
                                        .event(clone!(state, user, select, plan_type_signal => move |_: events::Change| {
                                            let value: String = select.value();
                                            let new_plan_type = PlanType::try_from(value.as_str()).unwrap_ji();
                                            plan_type_signal.set(Some(new_plan_type.clone()));
                                            if !value.trim().is_empty() {
                                                spawn_local(clone!(state, user, new_plan_type, plan_type_signal => async move {
                                                    let confirmed = confirm::Confirm {
                                                        title: "Upgrade plan".to_string(),
                                                        message: "Are you sure you want to upgrade the plan?".to_string(),
                                                        confirm_text: "Yes".to_string(),
                                                        cancel_text: "Cancel".to_string()
                                                    }.confirm().await;
                                                    if confirmed {
                                                        state.upgrade_plan(&user, new_plan_type);
                                                    } else {
                                                        plan_type_signal.set(None);
                                                    }
                                                }));
                                            }
                                        }))
                                    })
                                }))
                            }
                        }))
                    }))
                    .children([
                        html!("span", {
                            .text(&user.current_period_end)
                        }),
                    ])
                    .apply(clone!(user => move |dom| {
                        match user.school_id {
                            Some(school_id) => {
                                dom.child(html!("a", {
                                    .attr("href", &format!("/admin/schools/{school_id}"))
                                    .text(&user.school_account)
                                }))
                            },
                            None => {
                                dom.child(html!("span"))
                            }
                        }
                    }))
                    .child(html!("label", {
                        .child_signal(tier_override_signal.signal_cloned().map(clone!(state, user, tier_override_signal => move |tier_override| {
                            Some(html!("select" => HtmlSelectElement, {
                                .with_node!(select => {
                                    .children(&mut [
                                        html!("option", {
                                            .prop("value", "")
                                            .prop("selected", &tier_override == "")
                                        }),
                                        html!("option", {
                                            .text(&PlanTier::Basic.to_string())
                                            .prop("value", PlanTier::Basic.as_ref())
                                            .prop("selected", &tier_override == PlanTier::Basic.as_ref())
                                        }),
                                        html!("option", {
                                            .text(&PlanTier::Pro.to_string())
                                            .prop("value", PlanTier::Pro.as_ref())
                                            .prop("selected", &tier_override == PlanTier::Pro.as_ref())
                                        }),
                                    ])
                                    .event(clone!(state, user, select, tier_override_signal => move |_: events::Change| {
                                        spawn_local(clone!(state, user, select, tier_override_signal => async move {
                                            let confirmed = confirm::Confirm {
                                                title: "Override tier".to_string(),
                                                message: "Are you sure you want to override the plan tier?".to_string(),
                                                confirm_text: "Yes".to_string(),
                                                cancel_text: "Cancel".to_string()
                                            }.confirm().await;
                                            if confirmed {
                                                let value: String = select.value();
                                                let value = if value.is_empty() {
                                                    None
                                                } else {
                                                    Some(PlanTier::from_str(&value).unwrap_ji())
                                                };

                                                state.set_tier_override(&user, value);
                                            } else {
                                                tier_override_signal.set(String::new());
                                            }
                                        }));
                                    }))
                                })
                            }))
                        })))
                    }))
                    .child(html!("label", {
                        .child(html!("input" => HtmlInputElement, {
                            .with_node!(input => {
                                .attr("type", "checkbox")
                                .attr("aria-label", "ClassMate early access")
                                .prop_signal("checked", user.class_mate.signal())
                                .event(clone!(state, user => move |_: events::Change| {
                                    state.set_class_mate(&user, input.checked());
                                }))
                            })
                        }))
                    }))
                    .child(html!("label", {
                        .child(html!("select" => HtmlSelectElement, {
                            .with_node!(select => {
                                .child(html!("option", {
                                    .text("Actions")
                                    .prop("value", "")
                                    .prop("selected", true)
                                    .prop("disabled", true)
                                }))
                                .child(html!("option", {
                                    .text("Impersonate")
                                    .prop("value", "impersonate")
                                    .prop_signal("disabled", {
                                        let is_self = get_user_id().map_or(false, |id| id == user.id);
                                        user.blocked.signal().map(move |blocked| blocked || is_self)
                                    })
                                }))
                                .apply_if(matches!(user.login_type, UserLoginType::Google), |dom| {
                                    dom.child(html!("option", {
                                        .text("Switch to password")
                                        .prop("value", "switch_to_email")
                                    }))
                                })
                                .apply_if(matches!(user.login_type, UserLoginType::Email), clone!(user => move |dom| {
                                    dom.child(html!("option", {
                                        .text("Reset password")
                                        .prop("value", "send_password_reset")
                                        .prop_signal("disabled", user.blocked.signal())
                                    }))
                                }))
                                .apply_if(user.account_id.is_some(), |dom| {
                                    dom.child(html!("option", {
                                        .text("Clear account")
                                        .prop("value", "clear_account")
                                    }))
                                })
                                .event(clone!(state, user, select => move |_: events::Change| {
                                    let value = select.value();
                                    match value.as_str() {
                                        "impersonate" => {
                                            state.impersonate(&user);
                                            select.set_value("");
                                        }
                                        "switch_to_email" => {
                                            spawn_local(clone!(state, user, select => async move {
                                                let confirmed = confirm::Confirm {
                                                    title: "Switch to password".to_string(),
                                                    message: "Are you sure you want to switch this user to a password login?".to_string(),
                                                    confirm_text: "Switch".to_string(),
                                                    cancel_text: "Cancel".to_string(),
                                                }.confirm().await;
                                                if confirmed {
                                                    state.switch_to_basic_auth(&user);
                                                }
                                                select.set_value("");
                                            }));
                                        }
                                        "send_password_reset" => {
                                            state.send_password_reset(&user);
                                            select.set_value("");
                                        }
                                        "clear_account" => {
                                            spawn_local(clone!(state, user, select => async move {
                                                let confirmed = confirm::Confirm {
                                                    title: "Clear account".to_string(),
                                                    message: "Are you sure you want to clear this user's account? This action cannot be undone.".to_string(),
                                                    confirm_text: "Clear account".to_string(),
                                                    cancel_text: "Cancel".to_string(),
                                                }.confirm().await;
                                                if confirmed {
                                                    state.delete_user_account(&user);
                                                }
                                                select.set_value("");
                                            }));
                                        }
                                        _ => {}
                                    }
                                }))
                            })
                        }))
                    }))
                })
            })))
        })
    }
}

fn badge_to_json(badge: Option<UserBadge>) -> String {
    serde_json::to_string(&badge).unwrap_ji()
}

fn json_to_badge(json: &str) -> Option<UserBadge> {
    serde_json::from_str(json).unwrap_ji()
}
