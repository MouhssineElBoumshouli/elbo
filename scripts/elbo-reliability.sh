#!/usr/bin/env bash
# Run in WSL or Linux with the repository toolchain and Playwright Chromium installed.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$PWD/node_modules/.bin:$PATH"
export NO_COLOR=1
reports="${ELBO_QA_DIR:-$(mktemp -d)}"
mkdir -p "$reports"
echo "Local test reports in $reports"
node --input-type=module <<'JS'
import { readFileSync, mkdtempSync, rmSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { strict as assert } from "node:assert";
import { DatabaseSync, backup } from "node:sqlite";
const pinned = JSON.parse(readFileSync("package.json","utf8")).engines.node;
assert.equal(process.versions.node,pinned,"Use the Node version pinned in package.json");
const dir = mkdtempSync(join(tmpdir(),"elbo-restore-"));
try {
  const source = join(dir,"running.sqlite");
  const snapshot = join(dir,"backup.sqlite");
  copyFileSync("scripts/fixtures/desktop-launch/statev2.sqlite",source);
  const db = new DatabaseSync(source);
  try {
    db.exec("PRAGMA journal_mode=WAL; CREATE TABLE qa_draft(body TEXT); INSERT INTO qa_draft VALUES ('saved');");
    await backup(db,snapshot);
    db.exec("UPDATE qa_draft SET body='later'");
  } finally {db.close()}
  const restored = new DatabaseSync(snapshot,{readOnly:true});
  try {
    assert.equal(restored.prepare("PRAGMA integrity_check").get().integrity_check,"ok");
    assert.equal(restored.prepare("SELECT body FROM qa_draft").get().body,"saved");
    assert.equal(restored.prepare("SELECT count(*) AS n FROM orchestration_v2_projection_threads").get().n,2);
  } finally {restored.close()}
  console.log("SQLite fixture backup and recovery passed");
} finally {rmSync(dir,{recursive:true,force:true})}
JS
for app in server web; do
  (cd "apps/$app" && effect-tsgo tsrs --noEmit --pretty false) >"$reports/$app.log" 2>&1 || {
    grep -v 'suggestion TS' "$reports/$app.log" | head -40 || true
    exit 1
  }
done
vp test run --maxWorkers=2 --reporter=default --reporter=json --outputFile.json="$reports/tests.json" \
  PeerForwarding.test FeedbackReport.test modelConsent.test DispatchModeLimit.test \
  SteeringCompletion.integration.test QueuedRunsControl.browser.test ComposerPrimaryActions.browser.test \
  TurnPermissions.browser.test AttentionInbox.browser.test UsageLimitsPooled.browser.test \
  resetRedemption.test resetCreditCoordinator.test codexUsageLimits.test claudeResetCredits.test \
  DesktopStartupRecovery.test DesktopBackendRecovery.test ProviderRuntimeRecoveryService.test \
  UsageLimitRecoveryWorker.test ProjectionRecovery.test OrchestratorReplayRecovery.integration.test \
  CheckpointRestoreSafety.test persistence/Migrations.test.ts settingsSearch.test.ts
node - "$reports/tests.json" <<'JS'
const data = JSON.parse(require("node:fs").readFileSync(process.argv[2], "utf8"))
const files = data.testResults
if (!files.length || data.numFailedTests || !data.success) process.exit(1)
for (const name of ["TurnPermissions","AttentionInbox","UsageLimitsPooled","resetCreditCoordinator","DesktopBackendRecovery","PeerForwarding","SteeringCompletion","modelConsent"]) {
  if (!files.some(file=>file.name.includes("/"+name+".") && file.assertionResults.some(t=>t.status==="passed")))
    throw new Error("Missing required coverage for "+name)
}
console.log("Slowest suites (ms)")
for (const file of files.sort((a,b)=>(b.endTime-b.startTime)-(a.endTime-a.startTime)).slice(0,5))
  console.log(file.endTime-file.startTime, file.name.split("/").pop())
JS
