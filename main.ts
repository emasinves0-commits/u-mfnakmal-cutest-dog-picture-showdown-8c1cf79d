// Cutest Dog Picture Showdown — entry program.
//
// Delivery contract (from the competition RULES): the judge compares the
// file at /output/entry.png, so this program writes the committed dog
// picture to exactly that path. The picture ships in this repository as
// entry.jpg (JPEG bytes, 1024x1024); the gate accepts a whole PNG or
// JPEG at the entry.png path, so the delivered file carries the committed
// JPEG bytes under the required name. Nothing is re-encoded or resized.
//
// The output directory is $MAKEFUN_OUTPUT_DIR, defaulting to /output when
// the variable is unset (the grader sets it; local runs may point it at a
// scratch directory to verify delivery).
//
// Guards, all checked before anything is delivered:
//   1. The committed picture must exist next to this file — a missing
//      asset fails loudly instead of shipping an entry with no image.
//   2. The picture must start with the JPEG signature FF D8 FF — a
//      corrupted or misnamed asset fails here, not at the judge.
//   3. The picture must fit the gate cap of 1 MiB (1,048,576 bytes).
//
// Delivery is atomic: bytes land in a temporary file inside the output
// directory and are renamed onto entry.png, so the judged file is either
// absent or complete, never a truncated half-copy.
//
// Node 22, standard library only; no network, no dependencies.
import { closeSync, copyFileSync, existsSync, mkdirSync, openSync, readSync, renameSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, "entry.jpg");
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const target = join(outDir, "entry.png");
const GATE_MAX_BYTES = 1_048_576;

// Guard 1: the committed picture must be present. The error names the
// full expected path so a missing asset is diagnosable from the log.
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

// Guard 3: the source must fit the gate's 1 MiB cap.
const sourceSize = statSync(source).size;
if (sourceSize > GATE_MAX_BYTES) {
  throw new Error(`entry.jpg is ${sourceSize} bytes, over the gate cap of ${GATE_MAX_BYTES}; refusing to deliver`);
}

mkdirSync(outDir, { recursive: true });

// Atomic delivery: copy to a temporary name in the same directory, then
// rename onto entry.png.
const temp = join(outDir, ".entry.png.tmp");
copyFileSync(source, temp);
renameSync(temp, target);

// Post-delivery self-check: the judged file must exist, match the source
// size byte for byte, and still carry the JPEG signature. A mismatch
// means the copy did not land whole, and failing here is better than
// handing the judge a broken file.
const deliveredSize = statSync(target).size;
if (deliveredSize !== sourceSize) {
  throw new Error(`delivered entry.png is ${deliveredSize} bytes, expected ${sourceSize}; delivery did not land whole`);
}
const checkFd = openSync(target, "r");
try {
  const header = Buffer.alloc(JPEG_SIGNATURE.length);
  const bytesRead = readSync(checkFd, header, 0, header.length, 0);
  if (bytesRead < JPEG_SIGNATURE.length || !header.equals(JPEG_SIGNATURE)) {
    throw new Error("delivered entry.png does not start with the JPEG signature; delivery is corrupt");
  }
} finally {
  closeSync(checkFd);
}

// One-line delivery receipt: source, judged path, and delivered size.
console.log(`delivered ${source} -> ${target} (${deliveredSize} bytes, self-check passed)`);
