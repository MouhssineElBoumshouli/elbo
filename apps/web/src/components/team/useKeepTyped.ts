// team-layer: a stray Escape or click outside must not throw away what someone typed in a dialog.
// Cancel and the X still close it.
import { useState } from "react";

const STRAY = new Set(["escape-key", "outside-press"]);

/** Spread `popup` on the dialog's popup; ask `keepsOpen` with the reason the dialog wants to close. */
export function useKeepTyped() {
  const [dialog] = useState(() => {
    let typed = false;
    return {
      popup: {
        onInput: () => {
          typed = true;
        },
      },
      keepsOpen: (reason: string) => typed && STRAY.has(reason),
    };
  });
  return dialog;
}
