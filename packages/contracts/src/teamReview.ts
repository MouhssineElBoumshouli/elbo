import * as Schema from "effect/Schema";
import {
  ThreadId,
  ProjectId,
  NonNegativeInt,
  TrimmedNonEmptyString as Text,
} from "./baseSchemas.ts";
import { TeamMergeOther } from "./teamMerging.ts";
export const TeamReviewSeverity = Schema.Literals(["high", "medium", "low"]);
export type TeamReviewSeverity = typeof TeamReviewSeverity.Type;
export const TeamReviewLens = Schema.Literals(["integration", "logic", "security"]);
export type TeamReviewLens = typeof TeamReviewLens.Type;
export const TeamReviewOverlapKind = Schema.Literals([
  "same_lines",
  "same_function",
  "contract_change",
  "same_file",
]);
export type TeamReviewOverlapKind = typeof TeamReviewOverlapKind.Type;
const Line = Schema.Int.check(Schema.isGreaterThan(0));
export const TeamReviewFinding = Schema.Struct({
  id: Text,
  severity: TeamReviewSeverity,
  lens: TeamReviewLens,
  path: Text,
  startLine: Line,
  endLine: Line,
  title: Text,
  trigger: Text,
  impact: Text,
  evidence: Text,
  suggestion: Text,
  verified: Schema.Boolean,
  overlapKind: Schema.optionalKey(TeamReviewOverlapKind),
});
export type TeamReviewFinding = typeof TeamReviewFinding.Type;
export const TeamReviewResult = Schema.Struct({
  reviewId: Text,
  status: Schema.Literals([
    "queued",
    "running",
    "complete",
    "partial",
    "stale",
    "cancelled",
    "failed",
  ]),
  mineCommit: Schema.String,
  otherCommit: Schema.String,
  findings: Schema.Array(TeamReviewFinding),
  summary: Schema.String,
  mergeOrderHint: Schema.NullOr(Text),
  coverage: Schema.Struct({
    reviewedFiles: NonNegativeInt,
    totalFiles: NonNegativeInt,
    lensesRun: Schema.Array(TeamReviewLens),
    truncated: Schema.Boolean,
    notes: Schema.Array(Text),
  }),
  cached: Schema.Boolean,
});
export type TeamReviewResult = typeof TeamReviewResult.Type;
export const TeamReviewStart = Schema.Struct({
  projectId: ProjectId,
  threadId: Schema.optionalKey(ThreadId),
  other: TeamMergeOther,
  mode: Schema.optionalKey(Schema.Literals(["quick", "deep"])),
});
export type TeamReviewStart = typeof TeamReviewStart.Type;
export const TeamReviewId = Schema.Struct({ reviewId: Text });
