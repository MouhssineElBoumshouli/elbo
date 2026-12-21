// team-layer: reads what a decision file says was picked, from its "Picked: … Also looked at: …" line.

/** What was picked, without its closing period; "" when the text has no such line. */
export function readPicked(text: string): string {
  const line = /^Picked: (.*)$/mu.exec(text)?.[1] ?? "";
  return line
    .replace(/\. Also looked at: .*$/u, "")
    .trim()
    .replace(/\.+$/u, "");
}
