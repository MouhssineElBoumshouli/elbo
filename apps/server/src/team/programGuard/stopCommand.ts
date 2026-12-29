/**
 * Which programs a shell command would stop, read from its text. It guards against accidents,
 * not against an agent that hides what it does: a script file or an interpreter goes unread.
 */

export interface StopTargets {
  readonly pids: ReadonlyArray<number>;
  readonly ports: ReadonlyArray<number>;
  readonly names: ReadonlyArray<string>;
  /** It stops something the text does not name. */
  readonly unclear: boolean;
}

/** A running program a command would stop. */
export interface Program {
  readonly pid: number;
  readonly name: string;
  /** The chat whose agent started it, or null when no agent did. */
  readonly threadId: string | null;
}

const START = String.raw`(?:^|[\n;&|({\x60]|\b(?:xargs|sudo|then|do|exec|npx)\s+(?:-\S+\s+)*|(?:\s-\w*c|\s\/{1,2}c|-Command)\s+["']?)\s*`;
const STOP_WORD = new RegExp(
  String.raw`${START}(?:&\s*)?(kill|pkill|killall|taskkill|tskill|kill-port|stop-process|spps|fuser)(?:\.exe)?(?=\s|$|["'])([^\n;&|)}]*)`,
  "gi",
);
const PORT_LOOKUP = /\b(?:netstat|lsof|ss|fuser|kill-port|Get-NetTCPConnection)\b|LocalPort/i;

const numbersIn = (text: string) => [...text.matchAll(/(?<![\w.$-])\d+(?![\w.])/g)].map(Number);

const lookedUpPorts = (command: string) =>
  PORT_LOOKUP.test(command)
    ? [...command.matchAll(/(?<![\w.$-])(\d{2,5})(?:\/tcp)?(?![\w.])/g)]
        .map((match) => Number(match[1]))
        .filter((port) => port >= 80 && port <= 65_535)
    : [];

const lookedUpNames = (command: string) =>
  [
    ...command.matchAll(/\b(?:Get-Process|gps)\s+(?:-Name\s+)?["']?([\w][\w.*-]*)/gi),
    ...command.matchAll(/\bName\s*(?:=|-eq|-like)\s*["']+([^"']+)["']/gi),
    ...command.matchAll(/\bpgrep\s+(?:-\w+\s+)*["']?([^\s"'|)]+)/gi),
  ].map((match) => match[1]!);

/** `$!` and `%1` are jobs of the same shell, so the agent's own; so is a variable holding `$!`. */
const isOwnJob = (args: string, command: string) => {
  const target = /^\s*(?:-\S+\s+)*["']?(\$!|%\d+|\$\{?(\w+)\}?)["']?/.exec(args);
  if (!target) return false;
  return target[2] === undefined || new RegExp(String.raw`\b${target[2]}=["']?\$!`).test(command);
};

function targetsOf(verb: string, args: string, command: string): StopTargets {
  const none = { pids: [], ports: [], names: [], unclear: false };
  const word = (pattern: RegExp) => [...args.matchAll(pattern)].map((match) => match[1]!);
  switch (verb) {
    case "kill-port":
      return { ...none, ports: numbersIn(args) };
    case "fuser":
      return /\s-\w*k/.test(args) ? { ...none, ports: lookedUpPorts(command) } : none;
    case "pkill":
    case "killall": {
      const names = word(/(?:^|\s)["']?([^\s"'-][^\s"']*)/g).slice(-1);
      return { ...none, names, unclear: names.length === 0 };
    }
    case "taskkill": {
      const pids = word(/\/{1,2}PID\s+(\d+)/gi).map(Number);
      const names = word(/\/{1,2}IM\s+["']?([^\s"']+)/gi);
      if (pids.length + names.length > 0) return { ...none, pids, names };
      break;
    }
    case "kill":
    case "tskill":
    case "stop-process":
    case "spps": {
      if (/^\s*-(?:0|l)\b/.test(args) || isOwnJob(args, command)) return none;
      const names = word(/-Name\s+["']?([^\s"']+)/gi);
      // A number inside `$(…)` is what the lookup asks for, not a process.
      const pids = /\$\(|`/.test(args) ? [] : numbersIn(args.replace(/^\s*-\w+(?=\s+\d)/, " "));
      if (pids.length + names.length > 0) return { ...none, pids, names };
      break;
    }
  }
  const ports = lookedUpPorts(command);
  const names = lookedUpNames(command);
  return { ...none, ports, names, unclear: ports.length + names.length === 0 };
}

/** Undefined when the command stops nothing it did not start itself. */
export function readStopTargets(command: string): StopTargets | undefined {
  const found = [...command.matchAll(STOP_WORD)].map((match) =>
    targetsOf(match[1]!.toLowerCase(), match[2] ?? "", command),
  );
  const targets = {
    pids: [...new Set(found.flatMap(({ pids }) => pids))],
    ports: [...new Set(found.flatMap(({ ports }) => ports))],
    names: [...new Set(found.flatMap(({ names }) => names))],
    unclear: found.some(({ unclear }) => unclear),
  };
  const any = targets.pids.length + targets.ports.length + targets.names.length > 0;
  return any || targets.unclear ? targets : undefined;
}

/** What the person is asked before the command runs; undefined when only this chat's programs stop. */
export function strangersReason(
  programs: ReadonlyArray<Program>,
  threadId: string,
  unclear: boolean,
): string | undefined {
  const names = [
    ...new Set(programs.filter((program) => program.threadId !== threadId).map(({ name }) => name)),
  ];
  if (names.length > 0) {
    const listed = names.slice(0, 3).join(", ");
    const more = names.length > 3 ? ` and ${names.length - 3} more` : "";
    return `This would close ${listed}${more}, which this chat did not start.`;
  }
  return unclear ? "This closes a program, and Elbo cannot tell which one." : undefined;
}
