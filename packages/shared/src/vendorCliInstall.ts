// team-layer: OpenCode's install script, step by step in PowerShell (see the table below).
const OPENCODE_WINDOWS_INSTALL = [
  "$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'",
  "$m=irm https://opencode.ai/update/api/latest/cli/npm",
  "$p=if($m.package){$m.package}else{$m.metadata.package}; $s=$p -replace '/cli$',''",
  "$t='windows-'+$(if($env:PROCESSOR_ARCHITECTURE -eq 'ARM64'){'arm64'}else{'x64'})",
  "$d=Join-Path $env:TEMP ('opencode-'+[guid]::NewGuid()); New-Item -ItemType Directory $d|Out-Null",
  'iwr "https://registry.npmjs.org/$s/cli-$t/-/cli-$t-$($m.version).tgz" -OutFile "$d\\cli.tgz" -UseBasicParsing',
  "tar -xzf \"$d\\cli.tgz\" -C $d; $b=Join-Path $HOME '.opencode\\bin'; New-Item -ItemType Directory -Force $b|Out-Null",
  'Move-Item -Force "$d\\package\\bin\\opencode.exe" "$b\\opencode.exe"; Remove-Item -Recurse -Force $d',
].join("; ");

/**
 * The vendors' own install scripts for the CLIs T3 Code can set up on first run. The server runs
 * these and the clients show them, so both read this one table. None needs Node or sudo.
 */
const VENDOR_CLI_INSTALL_COMMANDS = {
  claudeAgent: {
    binary: "claude",
    posix: "curl -fsSL https://claude.ai/install.sh | bash",
    windows: "irm https://claude.ai/install.ps1 | iex",
  },
  codex: {
    binary: "codex",
    // CODEX_NON_INTERACTIVE skips the script's "Start Codex now?" prompt.
    posix: "curl -fsSL https://chatgpt.com/codex/install.sh | CODEX_NON_INTERACTIVE=1 sh",
    windows: "$env:CODEX_NON_INTERACTIVE='1'; irm https://chatgpt.com/codex/install.ps1 | iex",
  },
  antigravity: {
    binary: "agy",
    posix: "curl -fsSL https://antigravity.google/cli/install.sh | bash",
    windows: "irm https://antigravity.google/cli/install.ps1 | iex",
  },
  // team-layer: OpenCode ships a bash script only. On Windows these are its steps in PowerShell:
  // the npm package it names, unpacked to the same $HOME\.opencode\bin (opencode.ai/v2/install).
  opencode: {
    binary: "opencode",
    posix: "curl -fsSL https://opencode.ai/v2/install | bash -s -- --no-modify-path",
    windows: OPENCODE_WINDOWS_INSTALL,
  },
} as const;

export type VendorCliInstallDriver = keyof typeof VENDOR_CLI_INSTALL_COMMANDS;

function isVendorCliInstallDriver(driver: string): driver is VendorCliInstallDriver {
  return Object.hasOwn(VENDOR_CLI_INSTALL_COMMANDS, driver);
}

export function vendorCliInstallCommand(
  driver: VendorCliInstallDriver,
  platform: "darwin" | "linux" | "windows" | "unknown",
): string {
  const commands = VENDOR_CLI_INSTALL_COMMANDS[driver];
  return platform === "windows" ? commands.windows : commands.posix;
}

export function vendorCliBinary(driver: VendorCliInstallDriver): string {
  return VENDOR_CLI_INSTALL_COMMANDS[driver].binary;
}

/**
 * Where each script puts its CLI, given the env the script runs with. None of them changes the
 * PATH of a process that is already running, so the server appends these to the PATH it gives
 * providers.
 */
function vendorCliInstallDirectory(
  driver: VendorCliInstallDriver,
  input: {
    readonly platform: NodeJS.Platform;
    readonly home: string;
    readonly env: NodeJS.ProcessEnv;
  },
): string {
  const windows = input.platform === "win32";
  const read = (name: string) =>
    (windows
      ? Object.entries(input.env).findLast(([key]) => key.toUpperCase() === name)?.[1]
      : input.env[name]
    )?.trim() || undefined;
  // team-layer: OpenCode's script installs to ~/.opencode/bin on every platform.
  if (driver === "opencode") {
    return windows
      ? `${read("USERPROFILE") ?? input.home}\\.opencode\\bin`
      : `${read("HOME") ?? input.home}/.opencode/bin`;
  }
  if (!windows) return `${read("HOME") ?? input.home}/.local/bin`;
  const profile = read("USERPROFILE") ?? input.home;
  const localAppData = read("LOCALAPPDATA") ?? `${profile}\\AppData\\Local`;
  switch (driver) {
    case "claudeAgent":
      return `${profile}\\.local\\bin`;
    case "codex":
      return `${localAppData}\\Programs\\OpenAI\\Codex\\bin`;
    case "antigravity":
      return `${localAppData}\\agy\\bin`;
  }
}

export function vendorCliInstallDirectories(input: {
  readonly platform: NodeJS.Platform;
  readonly home: string;
  readonly env: NodeJS.ProcessEnv;
}): ReadonlyArray<string> {
  const drivers = Object.keys(VENDOR_CLI_INSTALL_COMMANDS).filter(isVendorCliInstallDriver);
  return [...new Set(drivers.map((driver) => vendorCliInstallDirectory(driver, input)))];
}
