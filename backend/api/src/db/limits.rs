//! The limits that admins set: see [`shared::domain::limits`].

use chrono::Utc;
use shared::domain::limits::{AdminLimit, LimitChange, LimitName};
use sqlx::{PgExecutor, PgPool};
use std::collections::HashMap;

use super::student;

/// The limits as they are now: what admins changed, and otherwise the defaults.
#[derive(Clone, Debug, Default)]
pub struct Limits(HashMap<LimitName, Option<u32>>);

impl Limits {
    /// `None` for no limit
    #[must_use]
    pub fn get(&self, name: LimitName) -> Option<u32> {
        let rule = name.rule();
        match self.0.get(&name) {
            // A release can narrow what a limit can be.
            Some(Some(value)) => Some((*value).clamp(rule.lowest, rule.highest)),
            Some(None) if rule.can_be_unlimited => None,
            _ => rule.default,
        }
    }

    /// The most that is allowed; `u32::MAX` if there is no limit.
    #[must_use]
    pub fn most(&self, name: LimitName) -> u32 {
        self.get(name).unwrap_or(u32::MAX)
    }

    /// [`Self::most`], to compare with the length of something.
    #[must_use]
    pub fn count(&self, name: LimitName) -> usize {
        self.most(name) as usize
    }

    /// The most bytes, of a limit in megabytes.
    #[must_use]
    pub fn bytes(&self, name: LimitName) -> usize {
        self.count(name).saturating_mul(1024 * 1024)
    }

    /// These limits with one changed, for tests.
    #[cfg(test)]
    pub fn with(mut self, name: LimitName, value: u32) -> Self {
        self.0.insert(name, Some(value));
        self
    }
}

/// The limits as they are now.
pub async fn all(db: impl PgExecutor<'_>) -> sqlx::Result<Limits> {
    let changed: HashMap<String, Option<i32>> = sqlx::query!("select name, value from site_limit")
        .fetch_all(db)
        .await?
        .into_iter()
        .map(|row| (row.name, row.value))
        .collect();
    let limits = LimitName::ALL.into_iter().filter_map(|name| {
        let value = changed.get(<&str>::from(name))?;
        // The table has no numbers below 0
        Some((name, value.map(i32::unsigned_abs)))
    });
    Ok(Limits(limits.collect()))
}

/// Every limit, and what an admin can make it.
pub async fn for_admins(db: &PgPool) -> sqlx::Result<Vec<AdminLimit>> {
    let limits = all(db).await?;
    let describe = |name: LimitName| {
        let rule = name.rule();
        AdminLimit {
            name,
            value: limits.get(name),
            default: rule.default,
            lowest: rule.lowest,
            highest: rule.highest,
            can_be_unlimited: rule.can_be_unlimited,
        }
    };
    Ok(LimitName::ALL.into_iter().map(describe).collect())
}

/// Change some limits, from now on and for everybody.
pub async fn update(db: &PgPool, changes: &[LimitChange]) -> sqlx::Result<()> {
    let mut txn = db.begin().await?;
    if changes
        .iter()
        .any(|it| it.name == LimitName::StudentIdleMinutes)
    {
        // Who was signed out by the time of before stays signed out: another child may be at that
        // tablet by now.
        let before = Utc::now() - student::idle_time(&all(&mut *txn).await?);
        sqlx::query!("delete from student_session where last_used < $1", before)
            .execute(&mut *txn)
            .await?;
    }
    for LimitChange { name, value } in changes {
        sqlx::query!(
            //language=SQL
            r#"
insert into site_limit (name, value) values ($1, $2)
on conflict (name) do update set value = excluded.value, updated_at = now()
"#,
            <&str>::from(*name),
            value.map(u32::cast_signed),
        )
        .execute(&mut *txn)
        .await?;
    }
    txn.commit().await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_limit_is_its_default_until_it_is_changed() {
        let limits = Limits::default();
        assert_eq!(limits.get(LimitName::PictureMb), Some(30));
        assert_eq!(limits.bytes(LimitName::PictureMb), 30 * 1024 * 1024);
        assert_eq!(limits.get(LimitName::PackageUploadsPerDay), None);
        assert_eq!(limits.most(LimitName::PackageUploadsPerDay), u32::MAX);
        let limits = limits.with(LimitName::PictureMb, 12);
        assert_eq!(limits.get(LimitName::PictureMb), Some(12));
    }

    #[test]
    fn a_saved_value_that_is_not_allowed_any_more_becomes_one_that_is() {
        let limits = Limits::default()
            .with(LimitName::PictureMb, 500)
            .with(LimitName::StudentPasswordTries, 0);
        assert_eq!(limits.get(LimitName::PictureMb), Some(30));
        assert_eq!(limits.get(LimitName::StudentPasswordTries), Some(3));
        let limits = Limits(HashMap::from([(LimitName::PictureMb, None)]));
        assert_eq!(limits.get(LimitName::PictureMb), Some(30));
    }
}
