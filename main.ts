// Cutest Dog Picture Showdown — entry program.
//
// Delivery contract: this program copies the committed dog picture
// (entry.jpg, sitting next to this file in the repository) into the output
// directory as entry.jpg, where the grader picks it up. The output
// directory is $MAKEFUN_OUTPUT_DIR, defaulting to /output when the
// variable is unset. The delivered bytes are exactly the committed bytes —
// the picture is never re-encoded, resized, or otherwise transformed.
//
// Two guards run before anything is delivered:
//   1. The source picture must exist — a missing asset fails loudly here
//      instead of silently shipping an entry with no image.
//   2. The source must really be a JPEG (first three bytes FF D8 FF) — a
//      corrupted or misnamed asset fails here instead of being judged as a
//      broken entry.
// The copy itself is atomic: bytes land in a temporary file inside the
// output directory first and are then renamed onto entry.jpg, so the
// delivered file is either absent or the complete picture, never a
// truncated half-copy.
//
// Node 22, standard library only; no network, no dependencies. The output
// directory comes from MAKEFUN_OUTPUT_DIR and defaults to /output.
import { closeSync, copyFileSync, existsSync, mkdirSync, openSync, readSync, renameSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, "entry.jpg");
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const target = join(outDir, "entry.jpg");

// Guard 1: the committed picture must be present. Name the full path in
// the error so a missing asset is diagnosable from the log alone.
if (!existsSync(source)) {
  throw new Error(`entry.jpg not found: expected the committed picture at ${source}`);
}

// Guard 2: the source must start with the JPEG signature FF D8 FF.
const JPEG_SIGNATURE = Buffer.from([0xff, 0xd8, 0xff]);
const fd = openSync(source, "r");
try {
  const header = Buffer.alloc(JPEG_SIGNATURE.length);
  const bytesRead = readSync(fd, header, 0, header.length, 0);
  if (bytesRead < JPEG_SIGNATURE.length || !header.equals(JPEG_SIGNATURE)) {
    throw new Error("entry.jpg does not start with the JPEG signature; refusing to deliver a non-JPEG asset");
  }
} finally {
  closeSync(fd);
}

mkdirSync(outDir, { recursive: true });

// Atomic delivery: copy to a temporary name in the same directory, then
// rename onto the final name.
const temp = join(outDir, ".entry.jpg.tmp");
copyFileSync(source, temp);
renameSync(temp, target);

// One-line delivery receipt: where the picture came from, where it landed,
// and how big it is — enough to audit a delivery from the log alone.
console.log(`delivered ${source} -> ${target} (${statSync(target).size} bytes)`);
