import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import assert from "node:assert/strict";

const cwd = fileURLToPath(new URL("../", import.meta.url));
const git = (...args) => execFileSync("git", args, { cwd, maxBuffer: 64 * 1024 * 1024 });
const tree = git("rev-parse", "HEAD^{tree}").toString().trim();
const manifest = git("show", tree + ":system.json");
const { version, download } = JSON.parse(manifest);
assert.match(version, /^\d+\.\d+\.\d+$/);
assert.equal(JSON.parse(git("show", tree + ":package.json")).version, version);
assert.ok(download.endsWith("/v" + version + "/yaus.zip"));

// Archive a tree, not a commit. A SHA-256 commit comment puts the ZIP
// end record 86 bytes from EOF. Foundry unzipper searches only 80 bytes.
const zip = git("archive", "--format=zip", tree, "system.json", "scripts",
  "styles", "templates", "lang", "LICENSE", "README.md");
assert.equal(zip.readUInt32LE(zip.length - 22), 0x06054b50, "Missing final ZIP end record");
assert.equal(zip.readUInt16LE(zip.length - 2), 0, "Unexpected ZIP comment");
const out = join(cwd, "..", "releases", "v" + version);
mkdirSync(out, { recursive: true });
writeFileSync(join(out, "yaus.zip"), zip);
writeFileSync(join(out, "system.json"), manifest);
console.log(out);
