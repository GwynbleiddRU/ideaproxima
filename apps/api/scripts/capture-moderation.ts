import { z } from "zod";
import { capture } from "../eval/capture";
await capture(
  z.enum(["screen", "judge"]).parse(process.argv[2]),
  z.enum(["calibration", "heldout"]).parse(process.argv[3]),
);
