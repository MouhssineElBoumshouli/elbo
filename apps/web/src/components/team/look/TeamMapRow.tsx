// team-layer: Settings -> Appearance -> Workspace backdrop & Frosted surfaces.
// Lets users pick Clean Studio (default), Pixel Koi, ASCII Drift, or World Map, plus
// glossy frosted glass surfaces without sacrificing performance.
import { useGT } from "gt-react";
import { SettingsRow } from "../../settings/settingsLayout";
import { Switch } from "../../ui/switch";
import {
  type ElboBackdropMode,
  setElboBackdrop,
  setElboFrosted,
  useElboBackdrop,
  useElboFrosted,
} from "./backdropStyle";
import { setTeamGlass, useTeamGlassShown } from "./windowGlass";

export function TeamMapRow() {
  const gt = useGT();
  const backdrop = useElboBackdrop();
  const frosted = useElboFrosted();
  const glassShown = useTeamGlassShown();

  const options: ReadonlyArray<{ readonly id: ElboBackdropMode; readonly label: string }> = [
    { id: "clean", label: gt`Clean` },
    { id: "pixel-koi", label: gt`Pixel Koi` },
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
            gt`Choose a clean studio canvas or a lightweight ambient backdrop (Pixel Koi, ASCII Drift, or World Map). Pauses automatically when hidden.`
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
