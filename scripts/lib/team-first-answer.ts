// team-layer: the timing report of the Windows first-answer check (scripts/team-first-answer.ts).

export interface TimedStep {
  readonly name: string;
  readonly ms: number;
  /** False for steps outside the user's clicks, such as the download. */
  readonly counted: boolean;
}

export function firstAnswerReport(steps: ReadonlyArray<TimedStep>, budgetMs: number) {
  const counted = steps.filter((step) => step.counted);
  const totalMs = counted.reduce((sum, step) => sum + step.ms, 0);
  return {
    steps,
    totalMs,
    budgetMs,
    withinBudget: totalMs <= budgetMs,
    costliest: [...counted].toSorted((a, b) => b.ms - a.ms).slice(0, 3),
  };
}

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

export function firstAnswerMarkdown(report: ReturnType<typeof firstAnswerReport>): string {
  return [
    "| Step | Time | Counted |",
    "| :--- | ---: | :--- |",
    ...report.steps.map(
      (step) => `| ${step.name} | ${seconds(step.ms)} | ${step.counted ? "yes" : "no"} |`,
    ),
    `| **Install to first answer** | **${seconds(report.totalMs)}** | budget ${seconds(report.budgetMs)}: ${report.withinBudget ? "within" : "over"} |`,
  ].join("\n");
}
