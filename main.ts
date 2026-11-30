// Cutest Dog Picture Showdown — entry program.
// Copies the committed dog picture to the output directory as entry.png.
// Node 22, standard library only; no network, no dependencies.
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
copyFileSync(join(here, "entry.jpg"), join(outDir, "entry.png"));
