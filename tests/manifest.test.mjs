import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const systemManifest = JSON.parse(
  fs.readFileSync(path.join(root, "system.json"), "utf8")
);
const moduleManifest = JSON.parse(
  fs.readFileSync(path.join(root, "module.json"), "utf8")
);

test("module.json mirrors system.json for API installations", () => {
  assert.deepEqual(moduleManifest, systemManifest);
});

test("manifests keep the same package identity and version", () => {
  assert.equal(moduleManifest.id, systemManifest.id);
  assert.equal(moduleManifest.version, systemManifest.version);
  assert.equal(moduleManifest.compatibility.verified, systemManifest.compatibility.verified);
});
