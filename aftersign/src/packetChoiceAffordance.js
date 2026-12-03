// Player-facing copy for the packet choice. Kept in the served-game module tree
// so the packet decision can state its irreversible consequence in one clear line.
export const PACKET_CHOICE_AFFORDANCE =
  "Choose before you leave: Io will remember whether the seal stayed whole.";

// #3210 AC-3a: one line on the first screen saying what the seal means,
// so the later "keep the seal" choice has a stake the player already knows.
export const SEAL_EXPLANATION =
  "The seal is your promise: a whole seal means you never read the packet; a broken seal means you did.";
