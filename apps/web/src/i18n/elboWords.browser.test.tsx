import { SOURCE_LOCALE } from "@t3tools/shared/elboWords";
import { T, useGT } from "gt-react";
import { expect, it } from "vite-plus/test";

import { render } from "../../test/render";
import { startI18n } from "./startI18n";

function Texts() {
  const gt = useGT();
  return (
    <p>
      <T>Created thread</T>. {gt`No archived threads`}
    </p>
  );
}

it.each([
  ["en", "Created chat. No archived chats"],
  ["fr", "Fil créé. Aucun fil archivé"],
])("shows both kinds of text in %s", async (locale, text) => {
  startI18n(SOURCE_LOCALE);
  await using screen = await render(<Texts />, { locale });
  await expect.element(screen.getByText(text)).toBeVisible();
});
