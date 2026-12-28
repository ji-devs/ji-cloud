//! The six-digit codes typed at `/kids`. Play codes (`jig_code`) and class codes (`class`) share
//! one box, so the two must never match. Both are picked here, under one lock.

use rand::Rng;
use shared::config::JIG_PLAYER_SESSION_CODE_MAX;
use sqlx::PgConnection;

/// Any constant will do, as long as nothing else locks on it.
const ENTRY_CODE_LOCK: i64 = 0x6a69_636f_6465;

/// How many random codes to try. Even with nine in ten codes taken, all of them being taken is a
/// one in a billion chance.
const TRIES: usize = 200;

/// Picks a code that is neither a play code nor a class code, or `None` if they're all but used
/// up. The code stays free until `txn` ends, so insert it in the same transaction.
pub async fn reserve(txn: &mut PgConnection) -> sqlx::Result<Option<i32>> {
    sqlx::query!("select pg_advisory_xact_lock($1)", ENTRY_CODE_LOCK)
        .execute(&mut *txn)
        .await?;

    let candidates: Vec<i32> = {
        let mut rng = rand::thread_rng();
        (0..TRIES)
            .map(|_| rng.gen_range(0..JIG_PLAYER_SESSION_CODE_MAX))
            .collect()
    };

    sqlx::query_scalar!(
        r#"
select c.code as "code!"
from unnest($1::int[]) with ordinality as c(code, ord)
where not exists (select 1 from jig_code where jig_code.code = c.code)
  and not exists (select 1 from class where class.code = c.code)
order by c.ord
limit 1
"#,
        &candidates[..],
    )
    .fetch_optional(&mut *txn)
    .await
}
