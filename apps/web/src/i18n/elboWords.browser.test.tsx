import { SOURCE_LOCALE } from "@t3tools/shared/elboWords";
import { T, useGT } from "gt-react";
import { expect, it } from "vite-plus/test";

import { render } from "../../test/render";
import { initializeI18n } from "./initializeI18n";

function Texts() {
  const gt = useGT();
  return (
    <p>
      <T>Created thread</T>. {gt`Archived threads will appear here.`}
    </p>
  );
}

it.each([
  ["en", "Created chat. Archived chats will appear here."],
  ["fr", "Fil créé. Les fils archivés apparaîtront ici."],
])("shows both kinds of text in %s", async (locale, text) => {
  initializeI18n(SOURCE_LOCALE);
  await using screen = await render(<Texts />, { locale });
  await expect.element(screen.getByText(text)).toBeVisible();
});
