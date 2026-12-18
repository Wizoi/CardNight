"use strict";

// Real bug, caught 2026-12-18 by an airplane-mode reload on an Android
// emulator: the service worker only precached what index.html's own
// <script>/<link> tags name, and the 30 character photos
// (people-images/<id>.jfif) aren't in any tag -- avatar.js builds each path
// from a table person's id at render time. Offline, every seat whose photo
// hadn't already been seen online rendered as a broken image.
//
// sw.js now derives the photo list from table-people-data.js's ids. This
// checks that derivation against the real data file and the real folder,
// so a renamed photo, a new character, or a changed id format can't
// quietly drop photos from the offline cache again.

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { makeChecker } = require("./check");

const TABLE_DIR = path.join(__dirname, "..");

function run() {
  const { check, summary } = makeChecker();

  // sw.js registers event listeners on `self` at load time; a stub is
  // enough to evaluate it and reach its top-level functions.
  const sandbox = { self: { addEventListener() {} } };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(TABLE_DIR, "sw.js"), "utf8"), sandbox);
  const portraitUrlsFromSource = vm.runInContext("portraitUrlsFromSource", sandbox);

  const source = fs.readFileSync(path.join(TABLE_DIR, "js", "table-people-data.js"), "utf8");
  const derived = portraitUrlsFromSource(source).slice().sort();
  const onDisk = fs
    .readdirSync(path.join(TABLE_DIR, "people-images"))
    .filter((f) => f.endsWith(".jfif"))
    .map((f) => `people-images/${f}`)
    .sort();

  check("sw.js finds a photo URL for every character in table-people-data.js", derived.length === 30);
  check("every photo URL sw.js derives exists in people-images/", derived.every((u) => onDisk.includes(u)));
  check("every photo in people-images/ is covered by sw.js's derived list", onDisk.every((u) => derived.includes(u)));

  return summary("sw-precache");
}

module.exports = { run };
if (require.main === module) process.exit(run());
