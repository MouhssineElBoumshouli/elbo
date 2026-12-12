// team-layer: Settings -> Appearance -> Workspace backdrop & Frosted surfaces.
// Lets users pick Clean Studio (default), Pixel Sharks, ASCII Drift, or World Map, plus
// glossy frosted glass surfaces and live motion controls with an interactive preview.
import { useGT } from "gt-react";
import { SettingsRow } from "../../settings/settingsLayout";
import { Switch } from "../../ui/switch";
import { ElboBackdropCanvas } from "./ElboBackdropCanvas";
import {
  type ElboBackdropMode,
  setElboBackdrop,
  setElboBackdropAnimate,
  setElboFrosted,
  useElboBackdrop,
  useElboBackdropAnimate,
  useElboFrosted,
} from "./backdropStyle";
import { setTeamGlass, useTeamGlassShown } from "./windowGlass";

export function TeamMapRow() {
  const gt = useGT();
  const backdrop = useElboBackdrop();
  const frosted = useElboFrosted();
  const animate = useElboBackdropAnimate();
  const glassShown = useTeamGlassShown();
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
        title={gt`Workspace backdrop`}
        description={
          glassShown ? (
            <>
              {gt`Not shown while Glass is on.`}{" "}
              <button
                type="button"
                className="cursor-pointer font-medium text-primary underline underline-offset-2"
                onClick={() => setTeamGlass(false)}
              >
                {gt`Turn off Glass`}
              </button>
            </>
          ) : (
            gt`Choose a clean studio canvas or a lightweight animated backdrop (Pixel Sharks, ASCII Drift, or World Map). Pauses automatically when hidden.`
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
                  disabled={glassShown}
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
      {!glassShown ? (
        <div
          aria-hidden="true"
          data-elbo-backdrop-preview={backdrop}
          className="relative mx-3 mb-2 flex h-36 items-center justify-center overflow-hidden rounded-xl border border-border bg-background"
        >
          <ElboBackdropCanvas isHero compact modeOverride={backdrop} />
          <div
            data-elbo-preview-composer=""
            className={
              frosted
                ? "relative z-10 flex w-64 max-w-[85%] flex-col gap-1.5 rounded-xl border border-border/80 bg-card/70 px-3.5 py-2.5 shadow-sm backdrop-blur-md"
                : "relative z-10 flex w-64 max-w-[85%] flex-col gap-1.5 rounded-xl border border-border bg-card px-3.5 py-2.5 shadow-sm"
            }
          >
            <span className="text-xs font-medium text-foreground">{gt`What's on your mind?`}</span>
            <span className="text-2xs text-muted-foreground">
              {backdrop === "pixel-koi"
                ? gt`Pixel Sharks backdrop active`
                : backdrop === "ascii-drift"
                  ? gt`ASCII Drift backdrop active`
                  : backdrop === "world-map"
                    ? gt`World Map backdrop active`
                    : gt`Clean studio canvas`}
            </span>
          </div>
        </div>
      ) : null}
      {hasAnimatedCanvas && !glassShown ? (
        <SettingsRow
          title={gt`Animate backdrop`}
          description={gt`Keep Pixel Sharks and ASCII Drift smoothly animated even if your OS disables system animations.`}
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
        title={gt`Frosted surfaces`}
        description={gt`Adds subtle translucent blur and glass highlights to the composer, model picker, and floating menus.`}
        control={
          <Switch
            checked={frosted}
            onCheckedChange={(checked) => setElboFrosted(checked)}
            aria-label={gt`Frosted surfaces`}
          />
        }
      />
    </>
  );
}
