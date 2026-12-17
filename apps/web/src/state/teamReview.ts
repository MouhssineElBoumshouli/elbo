import { createTeamReviewAtoms } from "@t3tools/client-runtime/state/teamReview";
import { connectionAtomRuntime } from "../connection/runtime";
export const teamReview = createTeamReviewAtoms(connectionAtomRuntime);
