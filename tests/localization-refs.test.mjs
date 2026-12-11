import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const en = JSON.parse(fs.readFileSync(path.join(root, "lang/en.json"), "utf8"));
const ru = JSON.parse(fs.readFileSync(path.join(root, "lang/ru.json"), "utf8"));

function walk(directory, files = []) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else if (/\.(mjs|hbs)$/.test(entry.name)) files.push(full);
  }
  return files;
}

test("every statically referenced YAUS localization key exists", () => {
  const files = [
    ...walk(path.join(root, "scripts")),
    ...walk(path.join(root, "templates"))
  ];
  const refs = new Set();
  for (const file of files) {
    const text = fs.readFileSync(file, "utf8");
    for (const match of text.matchAll(/["'](YAUS\.[A-Za-z0-9_.]+)["']/g)) {
      refs.add(match[1]);
    }
  }
  const missing = [...refs].filter(key => {
    if (key === "YAUS.Tabs") return false; // TABS labelPrefix, expanded by ApplicationV2.
    return !(key in en);
  }).sort();
  assert.deepEqual(missing, []);
});

test("every statically referenced Bar Brawl localization key exists", () => {
  const files = [
    ...walk(path.join(root, "scripts")),
    ...walk(path.join(root, "templates"))
  ];
  const refs = new Set();
  for (const file of files) {
    const text = fs.readFileSync(file, "utf8");
    for (const match of text.matchAll(/["'](barbrawl\.[A-Za-z0-9_.-]+)["']/g)) {
      refs.add(match[1]);
    }
  }
  const missing = [...refs].filter(key => !(key in en) || !(key in ru)).sort();
  assert.deepEqual(missing, []);
});

test("every rule error code has a localized message", () => {
  const files = walk(path.join(root, "scripts"));
  const codes = new Set();
  for (const file of files) {
    const text = fs.readFileSync(file, "utf8");
    for (const match of text.matchAll(/new YausRuleError\(\s*["']([A-Za-z0-9_]+)["']/g)) {
      codes.add(match[1]);
    }
  }
  const missing = [...codes].filter(code => !(`YAUS.Errors.${code}` in en)).sort();
  assert.deepEqual(missing, []);
});
