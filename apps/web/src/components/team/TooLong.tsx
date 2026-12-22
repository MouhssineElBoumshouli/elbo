// team-layer: says when a text is over its limit. A plain `maxLength` cuts pasted text without a
// word, so the end of a note is lost before anyone sees it.
export const isTooLong = (text: string, limit: number) => text.trim().length > limit;

export function TooLong(props: { readonly text: string; readonly limit: number }) {
  const over = props.text.trim().length - props.limit;
  return over <= 0 ? null : (
    <p role="alert" className="text-destructive-foreground text-xs">
      {over === 1 ? "1 character" : `${over} characters`} too long. Shorten it to save.
    </p>
  );
}
