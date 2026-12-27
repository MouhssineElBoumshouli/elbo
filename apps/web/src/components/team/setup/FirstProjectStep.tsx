// team-layer: step 1 of the first start: name a new project, open a folder, or join a team.
import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { Button } from "../../ui/button";
import { Input } from "../../ui/input";

export function FirstProjectStep(props: {
  /** The project this start will use, once there is one. */
  readonly title: string | null;
  readonly opening: boolean;
  readonly onCreate: (name: string) => Promise<boolean>;
  readonly onOpenFolder: () => void;
}) {
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [another, setAnother] = useState(false);

  if (props.title !== null && !another) {
    return (
      <div className="flex items-center gap-3 text-sm">
        <span className="min-w-0 truncate">{props.title}</span>
        <Button size="xs" variant="outline" onClick={() => setAnother(true)}>
          Use another
        </Button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <form
        className="flex max-w-md items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setCreating(true);
          void props.onCreate(name.trim()).then((made) => {
            setCreating(false);
            if (!made) return;
            setName("");
            setAnother(false);
          });
        }}
      >
        <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm text-muted-foreground">
          Name a new project
          <Input
            placeholder="For example: Quiz app"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <Button
          type="submit"
          variant={props.title === null ? "default" : "outline"}
          disabled={creating || name.trim() === ""}
        >
          {creating ? "Creating…" : "Create"}
        </Button>
      </form>
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <span>Or</span>
        <Button
          size="sm"
          variant="outline"
          disabled={props.opening}
          onClick={() => {
            setAnother(false);
            props.onOpenFolder();
          }}
        >
          {props.opening ? "Opening…" : "Open a folder you have"}
        </Button>
        <Button size="sm" variant="outline" render={<Link to="/join" />}>
          Join a team
        </Button>
        {props.title === null ? null : (
          <Button size="sm" variant="ghost-muted" onClick={() => setAnother(false)}>
            <span className="max-w-48 truncate">Keep {props.title}</span>
          </Button>
        )}
      </div>
    </div>
  );
}
