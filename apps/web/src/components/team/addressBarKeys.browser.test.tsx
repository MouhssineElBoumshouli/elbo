import { useRef } from "react";
import { page, userEvent } from "vite-plus/test/browser";
import { expect, it, vi } from "vite-plus/test";

import { isBrowserSurfaceFocused } from "~/lib/previewFocus";

import { render } from "../../../test/render";
import { shouldTypeToFocusComposer } from "../chat/composerFocusRedirect";
import { PreviewChromeRow } from "../preview/PreviewChromeRow";

function Panel(props: { readonly onSubmit: (url: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div data-preview-panel-mode="inline" tabIndex={-1}>
      <div data-preview-view>
        <PreviewChromeRow
          url=""
          loading={false}
          canGoBack={false}
          canGoForward={false}
          refreshDisabled={false}
          urlInputRef={input}
          onBack={vi.fn()}
          onForward={vi.fn()}
          onRefresh={vi.fn()}
          onStopLoading={vi.fn()}
          onOpenInBrowser={vi.fn()}
          onSubmit={props.onSubmit}
        />
      </div>
    </div>
  );
}

it("keeps the keyboard in the browser after an address, so the next one is not sent to the AI", async () => {
  const onSubmit = vi.fn();
  await using _screen = await render(<Panel onSubmit={onSubmit} />);
  const address = page.getByRole("textbox", { name: "Search or enter URL" });
  await userEvent.click(address);
  await userEvent.fill(address, "example.com");
  await userEvent.keyboard("{Enter}");
  expect(onSubmit).toHaveBeenCalledWith("example.com");
  expect(isBrowserSurfaceFocused()).toBe(true);

  let goesToChat: boolean | undefined;
  window.addEventListener("keydown", (event) => (goesToChat = shouldTypeToFocusComposer(event)), {
    once: true,
  });
  await userEvent.keyboard("a");
  expect(goesToChat).toBe(false);
});
