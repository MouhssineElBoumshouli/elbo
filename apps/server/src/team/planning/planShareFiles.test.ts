import { assert, describe, it } from "@effect/vitest";

import { decidedDecisionFile, rulesFromDecisionFiles, withPlanRules } from "./planShareFiles.ts";

const proposed = `---
title: Database
author: Sara
date: 2026-11-23
files: []
commit: abc
options: [SQLite, PostgreSQL]
decided_by: Sara, from the plan
status: proposed
from: plan
---

Picked: SQLite. Also looked at: PostgreSQL.

One file is simple to back up.

Rule for agents: Use SQLite through the ORM.
`;

describe("a team decision, decided", () => {
  it("records the pick, the rule, the votes and who decided; reopening puts it back", () => {
    const decided = decidedDecisionFile(proposed, {
      status: "active",
      pick: "PostgreSQL",
      rule: "Use PostgreSQL for every database.",
      votes: ["Adam: prefers PostgreSQL (the school runs it)", "Yassine: agrees"],
      decidedBy: "Sara",
    });
    assert.include(decided, "status: active");
    assert.include(decided, "decided_by: Sara, after the team's votes");
    assert.include(decided, "Picked: PostgreSQL. Also looked at: SQLite.");
    assert.include(decided, "Rule for agents: Use PostgreSQL for every database.");
    assert.notInclude(decided, "Use SQLite through the ORM.");
    assert.include(
      decided,
      "## Votes\n\n- Adam: prefers PostgreSQL (the school runs it)\n- Yassine: agrees",
    );

    const again = decidedDecisionFile(decided, {
      status: "proposed",
      pick: "PostgreSQL",
      rule: "Use PostgreSQL for every database.",
      votes: ["Adam: agrees"],
      decidedBy: null,
    });
    assert.include(again, "status: proposed");
    assert.strictEqual(again.split("## Votes").length, 2);
    assert.include(again, "- Adam: agrees");
  });

  it("rebuilds the code rules from active plan decisions only", () => {
    const active = decidedDecisionFile(proposed, {
      status: "active",
      pick: "SQLite",
      rule: "Use SQLite through the ORM.",
      votes: [],
      decidedBy: "Sara",
    });
    const rules = rulesFromDecisionFiles([
      { fileName: "0002-database.md", raw: active },
      { fileName: "0003-hosting.md", raw: proposed },
    ]);
    assert.deepStrictEqual(rules, ["Use SQLite through the ORM. (plan decision 0002)"]);
    const written = withPlanRules(
      { rulebook: "# Rulebook\n\n## Code rules\n", agents: null },
      rules,
    );
    assert.include(written.rulebook, "Use SQLite through the ORM. (plan decision 0002)");
    assert.include(written.agents, "- Use SQLite through the ORM. (plan decision 0002)");
  });
});
