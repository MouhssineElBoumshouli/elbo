// team-layer: Elbo's own app identity, the one place for it. Desktop, web, shared link parsers and
// scripts/build-desktop-artifact.ts read it, so Elbo installs next to T3 Code without sharing data.
export const TEAM_IDENTITY = {
  name: "Elbo",
  // The next Stable. Betas build as `<nextVersion>-nightly.<date>.<run>`; bump it after each Stable.
  nextVersion: "1.0.1",
  appId: "io.github.mouhssineelboumshouli.elbo",
  devAppId: "io.github.mouhssineelboumshouli.elbo.dev",
  // Also names the per-user install folder (%LOCALAPPDATA%\Programs\elbo) and the updater cache.
  packageName: "elbo",
  homeDirName: ".elbo",
  profileFolder: "elbo",
  devProfileFolder: "elbo-dev",
  protocol: "elbo",
  devProtocol: "elbo-dev",
  cliName: "elbo",
  installerArtifactName: "Elbo-${version}-${arch}.${ext}",
  updateRepository: "MouhssineElBoumshouli/elbo",
  author: "Mouhssine El Boumshouli",
  cloudEnabled: false,
  // No Elbo phone app yet: About and settings search hide upstream's App Store and Play links.
  phoneApp: false,
  // Off means nothing about usage leaves the app: no analytics key, host, device id or owner lookup.
  usageData: false,
  // Upstream's Wrapped page is drawn around T3's own logo, on screen and on its share picture.
  yearInReview: false,
} as const;

/** Stable is plain "Elbo"; upstream's nightly channel is our Beta. Takes desktop and web stage labels. */
export function teamDisplayName(stageLabel: string): string {
  const stage = stageLabel.trim().toLowerCase();
  if (stage === "dev") return `${TEAM_IDENTITY.name} (Dev)`;
  if (stage === "nightly") return `${TEAM_IDENTITY.name} (Beta)`;
  return TEAM_IDENTITY.name;
}

/** Matches Elbo's link schemes (elbo:, elbo-dev:) and, for links T3 Code tools still write, T3 Code's. */
export const TEAM_APP_LINK_PROTOCOL = new RegExp(
  `^(?:t3code|${TEAM_IDENTITY.protocol})(?:-[a-z]+)?:$`,
);

export const TEAM_USER_GUIDE_URL = `https://github.com/${TEAM_IDENTITY.updateRepository}/blob/main/docs/user/README.md`;

export const TEAM_PRIVACY_LINE = `${TEAM_IDENTITY.name} collects no usage data. Only if you turn on anonymous problem reports does it send short reports about where setup or a chat went wrong, never your messages, code or names. The AI tools you connect, such as Claude and Codex, have their own privacy policies.`;

// What upstream T3 Code uses today; the identity test fails if any of ours matches.
export const T3_CODE_IDENTITY = {
  appIds: ["com.t3tools.t3code", "com.t3tools.t3code.dev"],
  packageName: "t3code",
  homeDirName: ".t3",
  profileFolders: ["t3code", "t3code-v2", "t3code-dev", "T3 Code (Alpha)", "T3 Code (Dev)"],
  protocols: ["t3code", "t3code-dev"],
  cliName: "t3",
  installerArtifactName: "T3-Code-${version}-${arch}.${ext}",
} as const;

/**
 * The version About shows. Elbo's releases start at 1.0.0; a build without one (the dev server,
 * a source run) carries upstream's 0.x package version, which would read as older than T3 Code.
 */
export function teamVersionLabel(version: string): string {
  return version.startsWith("0.") ? `${TEAM_IDENTITY.nextVersion} (dev build)` : version;
}
