#![cfg(test)]

use crate::{Error, UsernameRegistry, UsernameRegistryClient};
use soroban_sdk::{
    testutils::{Address as _, Ledger as _},
    Address, BytesN, Env, String,
};

fn setup(env: &Env) -> UsernameRegistryClient {
    let id = env.register(UsernameRegistry, ());
    UsernameRegistryClient::new(env, &id)
}

// ---------------------------------------------------------------------------
// register / resolve
// ---------------------------------------------------------------------------

#[test]
fn register_then_resolve_returns_owner() {
    let env = Env::default();
    env.mock_all_auths();
    let client = setup(&env);

    let alice = Address::generate(&env);
    let handle = String::from_str(&env, "sinbuilder");

    assert_eq!(client.resolve(&handle), None); // not registered yet
    assert_eq!(client.is_taken(&handle), false);

    let ok = client.register(&handle, &alice);
    assert!(ok);

    assert_eq!(client.resolve(&handle), Some(alice.clone()));
    assert_eq!(client.is_taken(&handle), true);
    assert_eq!(client.get_handle(&alice), Some(handle));
}

#[test]
fn register_requires_owner_auth() {
    let env = Env::default();
    env.mock_all_auths();
    let client = setup(&env);

    let alice = Address::generate(&env);
    let handle = String::from_str(&env, "lananh");
    client.register(&handle, &alice);

    // The registration must have been authorized by `alice` herself.
    let auths = env.auths();
    assert_eq!(auths.len(), 1);
    assert_eq!(auths[0].0, alice);
}

#[test]
fn duplicate_handle_is_rejected() {
    let env = Env::default();
    env.mock_all_auths();
    let client = setup(&env);

    let alice = Address::generate(&env);
    let bob = Address::generate(&env);
    let handle = String::from_str(&env, "shopvn");

    client.register(&handle, &alice);
    // Even a different owner cannot take a handle that already exists.
    assert_eq!(
        client.try_register(&handle, &bob),
        Err(Ok(Error::HandleTaken))
    );
    // Original mapping is untouched.
    assert_eq!(client.resolve(&handle), Some(alice));
}

#[test]
fn resolve_unregistered_returns_none() {
    let env = Env::default();
    let client = setup(&env);
    let handle = String::from_str(&env, "ghosthandle");
    assert_eq!(client.resolve(&handle), None);
}

// ---------------------------------------------------------------------------
// normalization + validation
// ---------------------------------------------------------------------------

#[test]
fn handles_are_case_insensitive() {
    let env = Env::default();
    env.mock_all_auths();
    let client = setup(&env);

    let alice = Address::generate(&env);
    client.register(&String::from_str(&env, "SinBuilder"), &alice);

    // All case variants resolve to the same registration.
    assert_eq!(
        client.resolve(&String::from_str(&env, "sinbuilder")),
        Some(alice.clone())
    );
    assert_eq!(
        client.resolve(&String::from_str(&env, "SINBUILDER")),
        Some(alice.clone())
    );
    assert_eq!(client.is_taken(&String::from_str(&env, "sInBuIlDeR")), true);

    // And the normalized form is considered taken.
    let bob = Address::generate(&env);
    assert_eq!(
        client.try_register(&String::from_str(&env, "sinbuilder"), &bob),
        Err(Ok(Error::HandleTaken))
    );
}

#[test]
fn too_short_handle_is_invalid() {
    let env = Env::default();
    env.mock_all_auths();
    let client = setup(&env);
    let alice = Address::generate(&env);
    assert_eq!(
        client.try_register(&String::from_str(&env, "ab"), &alice),
        Err(Ok(Error::InvalidHandle))
    );
}

#[test]
fn too_long_handle_is_invalid() {
    let env = Env::default();
    env.mock_all_auths();
    let client = setup(&env);
    let alice = Address::generate(&env);
    // 21 characters (limit is 20)
    assert_eq!(
        client.try_register(&String::from_str(&env, "abcdefghijklmnopqrstu"), &alice),
        Err(Ok(Error::InvalidHandle))
    );
}

#[test]
fn illegal_characters_are_invalid() {
    let env = Env::default();
    env.mock_all_auths();
    let client = setup(&env);
    let alice = Address::generate(&env);
    // '!' and '@' are not allowed; only a-z 0-9 _
    assert_eq!(
        client.try_register(&String::from_str(&env, "hi!there"), &alice),
        Err(Ok(Error::InvalidHandle))
    );
    assert_eq!(
        client.try_register(&String::from_str(&env, "@handle"), &alice),
        Err(Ok(Error::InvalidHandle))
    );
    // underscores and digits are fine
    assert!(client.register(&String::from_str(&env, "sin_92"), &alice));
    assert_eq!(
        client.resolve(&String::from_str(&env, "sin_92")),
        Some(alice)
    );
}

// ---------------------------------------------------------------------------
// update
// ---------------------------------------------------------------------------

#[test]
fn update_repoints_handle_to_new_owner() {
    let env = Env::default();
    env.mock_all_auths();
    let client = setup(&env);

    let alice = Address::generate(&env);
    let alice_new = Address::generate(&env);
    let handle = String::from_str(&env, "sinbuilder");

    client.register(&handle, &alice);
    assert!(client.update(&handle, &alice_new));

    assert_eq!(client.resolve(&handle), Some(alice_new.clone()));
    // reverse lookups follow the move
    assert_eq!(client.get_handle(&alice), None);
    assert_eq!(client.get_handle(&alice_new), Some(handle));
}

#[test]
fn update_missing_handle_is_not_found() {
    let env = Env::default();
    env.mock_all_auths();
    let client = setup(&env);
    let someone = Address::generate(&env);
    assert_eq!(
        client.try_update(&String::from_str(&env, "nope123"), &someone),
        Err(Ok(Error::NotFound))
    );
}

#[test]
fn update_cooldown_blocks_rapid_changes() {
    let env = Env::default();
    env.mock_all_auths();
    let client = setup(&env);

    let alice = Address::generate(&env);
    let bob = Address::generate(&env);
    let carol = Address::generate(&env);
    let handle = String::from_str(&env, "wallet");

    env.ledger().with_mut(|li| li.timestamp = 1_000);
    client.register(&handle, &alice);

    // First update is allowed (no prior change on record).
    client.update(&handle, &bob);
    assert_eq!(client.resolve(&handle), Some(bob.clone()));

    // Immediate second update is blocked by the cooldown.
    assert_eq!(
        client.try_update(&handle, &carol),
        Err(Ok(Error::Cooldown))
    );

    // After the cooldown elapses, updating works again.
    env.ledger().with_mut(|li| li.timestamp = 1_000 + 61);
    client.update(&handle, &carol);
    assert_eq!(client.resolve(&handle), Some(carol));
}

// ---------------------------------------------------------------------------
// unregister
// ---------------------------------------------------------------------------

#[test]
fn unregister_frees_the_handle() {
    let env = Env::default();
    env.mock_all_auths();
    let client = setup(&env);

    let alice = Address::generate(&env);
    let bob = Address::generate(&env);
    let handle = String::from_str(&env, "sinbuilder");

    client.register(&handle, &alice);
    assert!(client.unregister(&handle));

    assert_eq!(client.resolve(&handle), None);
    assert_eq!(client.is_taken(&handle), false);
    assert_eq!(client.get_handle(&alice), None);

    // Freed handle can be registered by someone else.
    assert!(client.register(&handle, &bob));
    assert_eq!(client.resolve(&handle), Some(bob));
}

#[test]
fn unregister_missing_handle_is_not_found() {
    let env = Env::default();
    env.mock_all_auths();
    let client = setup(&env);
    assert_eq!(
        client.try_unregister(&String::from_str(&env, "nope123")),
        Err(Ok(Error::NotFound))
    );
}

// ---------------------------------------------------------------------------
// phone (Phase 2) — hashed off-chain, never stored in plaintext
// ---------------------------------------------------------------------------

#[test]
fn register_and_resolve_phone_hash() {
    let env = Env::default();
    env.mock_all_auths();
    let client = setup(&env);

    let alice = Address::generate(&env);
    // 32-byte SHA-256 digest computed client-side from e.g. "+84912345678".
    let phone_hash = BytesN::from_array(&env, &[9u8; 32]);

    assert_eq!(client.resolve_phone(&phone_hash), None);
    assert!(client.register_phone(&phone_hash, &alice));
    assert_eq!(client.resolve_phone(&phone_hash), Some(alice));

    // An unrelated hash still resolves to nothing.
    let other = BytesN::from_array(&env, &[1u8; 32]);
    assert_eq!(client.resolve_phone(&other), None);
}

#[test]
fn duplicate_phone_hash_is_rejected() {
    let env = Env::default();
    env.mock_all_auths();
    let client = setup(&env);

    let alice = Address::generate(&env);
    let bob = Address::generate(&env);
    let phone_hash = BytesN::from_array(&env, &[3u8; 32]);

    client.register_phone(&phone_hash, &alice);
    assert_eq!(
        client.try_register_phone(&phone_hash, &bob),
        Err(Ok(Error::PhoneTaken))
    );
    assert_eq!(client.resolve_phone(&phone_hash), Some(alice));
}
