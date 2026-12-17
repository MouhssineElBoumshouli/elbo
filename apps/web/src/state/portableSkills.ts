// team-layer: portable SKILL.md skills for the web client.
import { createPortableSkillsAtoms } from "@t3tools/client-runtime/state/portableSkills";

import { connectionAtomRuntime } from "../connection/runtime";

export const portableSkills = createPortableSkillsAtoms(connectionAtomRuntime);
