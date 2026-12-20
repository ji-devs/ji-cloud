//! A small deterministic random number generator, so a seed always gives the same puzzle on
//! every device.

/// Mulberry32: fast, 32-bit state, good enough for shuffling letters.
#[derive(Clone, Debug)]
pub struct Rng(u32);

impl Rng {
    /// A generator for a seed
    pub fn new(seed: u32) -> Self {
        Self(seed)
    }

    /// The next 32 random bits
    pub fn next_u32(&mut self) -> u32 {
        self.0 = self.0.wrapping_add(0x6D2B_79F5);
        let mut t = self.0;
        t = (t ^ (t >> 15)).wrapping_mul(t | 1);
        t ^= t.wrapping_add((t ^ (t >> 7)).wrapping_mul(t | 61));
        t ^ (t >> 14)
    }

    /// A number in `0..n` (0 when `n` is 0)
    pub fn below(&mut self, n: usize) -> usize {
        if n == 0 {
            0
        } else {
            (self.next_u32() as u64 * n as u64 >> 32) as usize
        }
    }

    /// A random element
    pub fn pick<'a, T>(&mut self, items: &'a [T]) -> Option<&'a T> {
        if items.is_empty() {
            None
        } else {
            items.get(self.below(items.len()))
        }
    }

    /// Shuffle in place (Fisher–Yates)
    pub fn shuffle<T>(&mut self, items: &mut [T]) {
        for i in (1..items.len()).rev() {
            let j = self.below(i + 1);
            items.swap(i, j);
        }
    }
}

/// A new seed from any entropy (the editor passes `Math.random()` bits; tests pass numbers).
pub fn derive_seed(entropy: u32, salt: u32) -> u32 {
    Rng::new(entropy ^ salt.rotate_left(16)).next_u32()
}
