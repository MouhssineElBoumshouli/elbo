// team-layer: environment for Git calls that reach the network, so they fail instead of waiting
// for a password nobody can type, and answer in English.
export const QUIET_GIT_ENV = {
  GIT_TERMINAL_PROMPT: "0",
  LC_ALL: "C",
  GCM_INTERACTIVE: "never",
};
