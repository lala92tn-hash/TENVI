#![no_std]
//! TenVi — UsernameRegistry
//!
//! An on-chain registry that maps a human-friendly handle (`@username`) or a
//! privacy-preserving phone hash to a real Stellar address. The contract never
//! custodies funds — it only answers "which address does this name point to?".
//! Real payments still go through Stellar's normal payment path; this contract
//! is a thin, composable "address book" that sits in front of the send step.
//!
//! Storage model (persistent):
//!   DataKey::Handle(handle)  -> Address   ("handle:<normalized>" in the brief)
//!   DataKey::Phone(hash32)   -> Address   ("phone:<sha256>"     in the brief)
//!   DataKey::Reverse(addr)   -> String    (address -> handle, for profile UX)
//!   DataKey::LastChange(addr)-> u64       (anti-squatting cooldown bookkeeping)

use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, symbol_short, Address, BytesN, Env, String,
};

// ----- Handle rules -----------------------------------------------------------
const MIN_LEN: u32 = 3;
const MAX_LEN: u32 = 20;

// Anti-squatting: minimum seconds between two consecutive `update`s of one owner.
// Kept modest so it is easy to demo, still meaningful as a squatting deterrent.
const COOLDOWN_SECONDS: u64 = 60;

// TTL management for persistent entries (~5s/ledger => ~30 days of headroom).
const BUMP_AMOUNT: u32 = 518_400;
const LIFETIME_THRESHOLD: u32 = 509_760; // extend when TTL drops below this

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    /// Handle already registered by someone.
    HandleTaken = 1,
    /// Handle failed validation (length / allowed characters).
    InvalidHandle = 2,
    /// Handle (or phone) not registered.
    NotFound = 3,
    /// Caller is not the current owner of the handle.
    NotOwner = 4,
    /// Phone hash already registered.
    PhoneTaken = 5,
    /// Handle changed too recently (anti-squatting cooldown).
    Cooldown = 6,
}

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Handle(String),      // normalized handle -> owner address
    Phone(BytesN<32>),   // sha256(phone) -> owner address
    Reverse(Address),    // owner address -> handle (reverse lookup)
    LastChange(Address), // owner address -> last `update` timestamp
}

#[contract]
pub struct UsernameRegistry;

#[contractimpl]
impl UsernameRegistry {
    /// Register a brand new `handle` pointing to `owner`.
    /// Requires `owner`'s authorization. Panics `HandleTaken` if taken,
    /// `InvalidHandle` if the handle does not pass validation.
    pub fn register(env: Env, handle: String, owner: Address) -> bool {
        owner.require_auth();

        let h = match normalize(&env, &handle) {
            Some(h) => h,
            None => env.panic_with_error(Error::InvalidHandle),
        };

        let key = DataKey::Handle(h.clone());
        if env.storage().persistent().has(&key) {
            env.panic_with_error(Error::HandleTaken);
        }

        env.storage().persistent().set(&key, &owner);
        env.storage()
            .persistent()
            .set(&DataKey::Reverse(owner.clone()), &h);

        bump(&env, &key);
        bump(&env, &DataKey::Reverse(owner.clone()));

        env.events()
            .publish((symbol_short!("register"), owner), h);
        true
    }

    /// Register a phone number that has ALREADY been hashed (SHA-256) client-side.
    /// The plaintext phone number is never sent to or stored by the contract.
    pub fn register_phone(env: Env, phone_hash: BytesN<32>, owner: Address) -> bool {
        owner.require_auth();

        let key = DataKey::Phone(phone_hash);
        if env.storage().persistent().has(&key) {
            env.panic_with_error(Error::PhoneTaken);
        }

        env.storage().persistent().set(&key, &owner);
        bump(&env, &key);

        env.events()
            .publish((symbol_short!("reg_phone"),), owner);
        true
    }

    /// Resolve a `handle` to its address. Returns `None` if not registered
    /// (or if the handle is invalid).
    pub fn resolve(env: Env, handle: String) -> Option<Address> {
        let h = normalize(&env, &handle)?;
        env.storage().persistent().get(&DataKey::Handle(h))
    }

    /// Resolve a phone hash to its address. Returns `None` if not registered.
    pub fn resolve_phone(env: Env, phone_hash: BytesN<32>) -> Option<Address> {
        env.storage().persistent().get(&DataKey::Phone(phone_hash))
    }

    /// Repoint `handle` to `new_owner`. Requires the CURRENT owner's auth.
    /// Enforces an anti-squatting cooldown between consecutive updates.
    pub fn update(env: Env, handle: String, new_owner: Address) -> bool {
        let h = match normalize(&env, &handle) {
            Some(h) => h,
            None => env.panic_with_error(Error::InvalidHandle),
        };

        let key = DataKey::Handle(h.clone());
        let current: Address = match env.storage().persistent().get(&key) {
            Some(a) => a,
            None => env.panic_with_error(Error::NotFound),
        };

        current.require_auth();

        // Cooldown: only enforced between consecutive updates (first update free).
        let now = env.ledger().timestamp();
        let last: Option<u64> = env
            .storage()
            .persistent()
            .get(&DataKey::LastChange(current.clone()));
        if let Some(last_ts) = last {
            if now < last_ts + COOLDOWN_SECONDS {
                env.panic_with_error(Error::Cooldown);
            }
        }

        env.storage().persistent().set(&key, &new_owner);

        // Move reverse lookup from the old owner to the new owner.
        env.storage()
            .persistent()
            .remove(&DataKey::Reverse(current.clone()));
        env.storage()
            .persistent()
            .set(&DataKey::Reverse(new_owner.clone()), &h);
        env.storage()
            .persistent()
            .set(&DataKey::LastChange(new_owner.clone()), &now);

        bump(&env, &key);
        bump(&env, &DataKey::Reverse(new_owner.clone()));

        env.events()
            .publish((symbol_short!("update"), current), new_owner);
        true
    }

    /// Remove a handle registration. Requires the current owner's auth.
    pub fn unregister(env: Env, handle: String) -> bool {
        let h = match normalize(&env, &handle) {
            Some(h) => h,
            None => env.panic_with_error(Error::InvalidHandle),
        };

        let key = DataKey::Handle(h.clone());
        let owner: Address = match env.storage().persistent().get(&key) {
            Some(a) => a,
            None => env.panic_with_error(Error::NotFound),
        };

        owner.require_auth();

        env.storage().persistent().remove(&key);
        env.storage()
            .persistent()
            .remove(&DataKey::Reverse(owner.clone()));
        env.storage()
            .persistent()
            .remove(&DataKey::LastChange(owner.clone()));

        env.events().publish((symbol_short!("unreg"), owner), h);
        true
    }

    /// True if `handle` is already registered. Used by the UI to check names
    /// in real time while the user types. Invalid handles report `false`.
    pub fn is_taken(env: Env, handle: String) -> bool {
        match normalize(&env, &handle) {
            Some(h) => env.storage().persistent().has(&DataKey::Handle(h)),
            None => false,
        }
    }

    /// Reverse lookup: the handle currently owned by `owner`, if any.
    /// Powers the "My Profile" screen.
    pub fn get_handle(env: Env, owner: Address) -> Option<String> {
        env.storage().persistent().get(&DataKey::Reverse(owner))
    }
}

// ----- helpers ---------------------------------------------------------------

/// Normalize + validate a handle:
///   * length 3..=20 bytes
///   * ASCII letters are lowercased
///   * only `a-z`, `0-9`, `_` allowed
/// Returns the normalized handle, or `None` if it is invalid.
fn normalize(env: &Env, handle: &String) -> Option<String> {
    let len = handle.len();
    if len < MIN_LEN || len > MAX_LEN {
        return None;
    }

    let mut buf = [0u8; MAX_LEN as usize];
    let slice = &mut buf[..len as usize];
    handle.copy_into_slice(slice);

    let mut i = 0usize;
    while i < slice.len() {
        let c = slice[i];
        if c.is_ascii_uppercase() {
            slice[i] = c + 32; // to lowercase
        } else if c.is_ascii_lowercase() || c.is_ascii_digit() || c == b'_' {
            // allowed as-is
        } else {
            return None;
        }
        i += 1;
    }

    Some(String::from_bytes(env, slice))
}

/// Extend the TTL of a persistent entry so registrations don't get archived.
fn bump(env: &Env, key: &DataKey) {
    env.storage()
        .persistent()
        .extend_ttl(key, LIFETIME_THRESHOLD, BUMP_AMOUNT);
}

mod test;
