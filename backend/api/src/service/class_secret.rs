//! Passwords and card tokens for students in ClassMate classes.
//!
//! Teachers reprint cards, so the server has to be able to read both. They are encrypted with
//! `CLASS_PASSWORD_KEY`, and each is tied to its student: one copied to another row won't open.

use rand::Rng;
use sha2::{Digest, Sha256};
use shared::domain::class::StudentId;
use std::collections::HashSet;

pub type Key = [u8; 32];

#[derive(Clone, Copy)]
pub enum Kind {
    Password,
    CardToken,
}

fn footer(kind: Kind, student: StudentId) -> String {
    let kind = match kind {
        Kind::Password => "password",
        Kind::CardToken => "card",
    };
    format!("class-{kind}:{student}")
}

pub fn encrypt(key: &Key, kind: Kind, student: StudentId, secret: &str) -> anyhow::Result<String> {
    let footer = footer(kind, student);
    paseto::v2::local::local_paseto(secret, Some(&footer), key)
        .map_err(|_| anyhow::anyhow!("failed to encrypt a student's secret"))
}

pub fn decrypt(key: &Key, kind: Kind, student: StudentId, stored: &str) -> anyhow::Result<String> {
    let footer = footer(kind, student);
    // The error could quote what it was given, so it isn't passed on
    paseto::v2::local::decrypt_paseto(stored, Some(&footer), key)
        .map_err(|_| anyhow::anyhow!("failed to decrypt a student's secret"))
}

/// A four-digit password that isn't in `used`. `None` when the class has run out.
pub fn new_password(used: &HashSet<String>) -> Option<String> {
    let free: Vec<String> = (1000..=9999)
        .map(|n: u16| n.to_string())
        .filter(|password| !used.contains(password))
        .collect();
    (!free.is_empty()).then(|| free[rand::thread_rng().gen_range(0..free.len())].clone())
}

/// The secret in a card's QR code: 192 random bits.
pub fn new_card_token() -> String {
    let bytes: [u8; 24] = rand::thread_rng().gen();
    base64::encode_config(bytes, base64::URL_SAFE_NO_PAD)
}

pub fn hash_card_token(token: &str) -> Vec<u8> {
    Sha256::digest(token.as_bytes()).to_vec()
}

#[cfg(test)]
mod tests {
    use super::*;

    const KEY: Key = [7; 32];

    #[test]
    fn a_secret_opens_only_for_its_own_student_and_kind() {
        let (noa, dan) = (StudentId::from_u128(1), StudentId::from_u128(2));
        let stored = encrypt(&KEY, Kind::Password, noa, "4821").unwrap();
        assert!(!stored.contains("4821"));
        assert_eq!(decrypt(&KEY, Kind::Password, noa, &stored).unwrap(), "4821");
        assert!(decrypt(&KEY, Kind::Password, dan, &stored).is_err());
        assert!(decrypt(&KEY, Kind::CardToken, noa, &stored).is_err());
        assert!(decrypt(&[8; 32], Kind::Password, noa, &stored).is_err());
    }

    #[test]
    fn passwords_are_four_digits_and_never_repeat() {
        let mut used = HashSet::new();
        for _ in 0..500 {
            let password = new_password(&used).unwrap();
            assert_eq!(password.len(), 4);
            assert!(used.insert(password));
        }
        let all = (1000..=9999).map(|n: u16| n.to_string()).collect();
        assert_eq!(new_password(&all), None);
    }
}
