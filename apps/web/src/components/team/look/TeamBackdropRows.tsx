// team-layer: Settings -> Appearance: what shows behind the window, whether it moves, and glass.
import { useGT } from "gt-react";
import { SettingsRow } from "../../settings/settingsLayout";
import { Switch } from "../../ui/switch";
import { ElboBackdrop } from "./backdrop/ElboBackdrop";
import {
  type ElboBackdropMode,
  setElboBackdrop,
  setElboBackdropAnimate,
  setElboGlass,
  useElboBackdrop,
  useElboBackdropAnimate,
  useElboGlass,
} from "./backdropStyle";
import { setWindowGlass, useWindowGlassShown } from "./windowGlass";

export function TeamBackdropRows() {
  const gt = useGT();
  const backdrop = useElboBackdrop();
  const glass = useElboGlass();
  const animate = useElboBackdropAnimate();
  const windowGlassShown = useWindowGlassShown();
  const hasAnimatedCanvas = backdrop === "pixel-koi" || backdrop === "ascii-drift";

  const options: ReadonlyArray<{ readonly id: ElboBackdropMode; readonly label: string }> = [
    { id: "clean", label: gt`Clean` },
    { id: "pixel-koi", label: gt`Pixel Sharks` },
    { id: "ascii-drift", label: gt`ASCII Drift` },
    { id: "world-map", label: gt`World Map` },
  ];

  return (
    <>
      <SettingsRow
        id="workspace-backdrop"
        title={gt`Workspace backdrop`}
        description={
          windowGlassShown ? (
            <>
              {gt`Not shown while the see-through window is on.`}{" "}
              <button
                type="button"
                className="cursor-pointer font-medium text-primary underline underline-offset-2"
                onClick={() => setWindowGlass(false)}
              >
                {gt`Turn it off`}
              </button>
            </>
          ) : (
            gt`What shows behind the whole window. Pixel Sharks and ASCII Drift move, and pause while the window is hidden.`
          )
        }
        control={
          <div
            role="radiogroup"
            aria-label={gt`Workspace backdrop`}
            className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-border bg-muted/60 p-0.5"
          >
            {options.map((option) => {
              const selected = backdrop === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={windowGlassShown}
                  onClick={() => setElboBackdrop(option.id)}
                  className={
                    selected
                      ? "cursor-pointer rounded-md bg-background px-2.5 py-1 text-xs font-medium text-foreground shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:cursor-not-allowed disabled:opacity-50"
                      : "cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:cursor-not-allowed disabled:opacity-50"
                  }
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        }
      />
      {!windowGlassShown ? (
        <div className="relative isolate mx-3 mb-2 flex h-36 items-center justify-center overflow-hidden rounded-xl border border-border">
          <ElboBackdrop compact />
          <span className="surface-glass w-64 max-w-[85%] rounded-full border border-border px-4 py-2 text-xs text-muted-foreground">
            {gt`What's on your mind?`}
          </span>
        </div>
      ) : null}
      {hasAnimatedCanvas && !windowGlassShown ? (
        <SettingsRow
          title={gt`Animate backdrop`}
          description={gt`Pixel Sharks and ASCII Drift move, even when Windows' own animations are off.`}
          control={
            <Switch
              checked={animate}
              onCheckedChange={(checked) => setElboBackdropAnimate(checked)}
              aria-label={gt`Animate backdrop`}
            />
          }
        />
      ) : null}
      <SettingsRow
        id="setting-glass"
        title={gt`Glass`}
        description={gt`See-through sidebar, message box, menus and dialogs, with the backdrop blurred behind them. Off makes them solid.`}
        control={
          <Switch
            checked={glass}
            onCheckedChange={(checked) => setElboGlass(checked)}
            aria-label={gt`Glass`}
          />
        }
      />
    </>
  );
}
