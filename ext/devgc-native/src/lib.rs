//! The app's Rust, an nshm of its own (`nsh.json` `"dependencies"`): what
//! `App.tsx` imports from `devgc-native`. Their TypeScript declarations are
//! generated from these types into `.nsh/types/devgc-native.d.ts`.
//!
//! Empty in step 1 (UI with sample data). Settings (step 2) and the scan
//! (step 3) add their exports here.

use nsh_core::prelude::*;

/// What the nshm exports to TSX, imported from `devgc-native`.
#[native_module("devgc-native")]
fn native(_registry: &mut Registry) {}
