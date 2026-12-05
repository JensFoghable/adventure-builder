import { Level } from "./kit";
import { starfallObservatory } from "./starfall";
import { sunspire } from "./sunspire";
import { mirrorgroveTemple } from "./mirrorgrove";
import { switchbackMine } from "./switchback";
import { prospectorsClaim } from "./prospector";
import { brokenLine } from "./brokenline";
import { carversRiddle } from "./carver";
import { highwatch } from "./highwatch";
import { frostfallGlen } from "./frostfall";
import { toymakersHouse } from "./toymaker";

export const LEGENDARY: { id: string; label: string; make: () => Level }[] = [
  { id: "starfall", label: "Starfall Observatory", make: starfallObservatory },
  { id: "sunspire", label: "The Sunspire", make: sunspire },
  { id: "mirrorgrove", label: "Mirrorgrove Temple", make: mirrorgroveTemple },
  { id: "switchback", label: "The Switchback Mine", make: switchbackMine },
  { id: "prospector", label: "The Prospector's Claim", make: prospectorsClaim },
  { id: "brokenline", label: "The Broken Line", make: brokenLine },
  { id: "carver", label: "The Carver's Riddle", make: carversRiddle },
  { id: "highwatch", label: "The Siege of Highwatch", make: highwatch },
  { id: "frostfall", label: "Frostfall Glen", make: frostfallGlen },
  { id: "toymaker", label: "The Toymaker's House", make: toymakersHouse },
];
