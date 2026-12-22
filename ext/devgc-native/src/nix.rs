//! Nix: its GC roots and its GC. The scan and the trash use only `roots`, which runs no Nix
//! command; `gc` runs `nix-store --gc`, on the user's press.

pub mod gc;
pub mod roots;
