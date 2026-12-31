import { msg } from "gt-react";

// team-layer: plain words (team/mockups/slice3); was "Ask anything. @ files, $ skills, / commands".
export const DEFAULT_COMPOSER_PLACEHOLDER = msg(
  "Ask Elbo to change something, or type @ to point at a file",
);

/** A "No project" chat has no files to point at. */
export const NO_FILES_COMPOSER_PLACEHOLDER = msg("Ask Elbo anything");
