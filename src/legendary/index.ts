import { Level } from "./kit";
import { starfallObservatory } from "./starfall";
import { sunspire } from "./sunspire";
import { mirrorgroveTemple } from "./mirrorgrove";
import { switchbackMine } from "./switchback";

export const LEGENDARY: { id: string; label: string; make: () => Level }[] = [
  { id: "starfall", label: "Starfall Observatory", make: starfallObservatory },
  { id: "sunspire", label: "The Sunspire", make: sunspire },
  { id: "mirrorgrove", label: "Mirrorgrove Temple", make: mirrorgroveTemple },
  { id: "switchback", label: "The Switchback Mine", make: switchbackMine },
];
