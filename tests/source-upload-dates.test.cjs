const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript"),
  Module = require("node:module");
require.extensions[".ts"] = (m, f) =>
  m._compile(
    ts.transpileModule(fs.readFileSync(f, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
      },
    }).outputText,
    f,
  );
const {
  collectFolderDates,
  formatUploadDate,
} = require("../src/lib/source-media.ts");
const prefix = "projects/project/source/",
  dates = {};
test("folder time is the latest nested completed upload, independent of listing order", () => {
  collectFolderDates(
    prefix,
    [
      {
        Key: prefix + "Day 1/Camera A/clip.mov",
        LastModified: new Date("2026-12-01T09:00:00Z"),
      },
      {
        Key: prefix + "Day 1/Audio/sound.wav",
        LastModified: new Date("2026-12-03T11:00:00Z"),
      },
    ],
    dates,
  );
  collectFolderDates(
    prefix,
    [
      {
        Key: prefix + "Day 1/earlier.txt",
        LastModified: new Date("2026-12-02T12:00:00Z"),
      },
      {
        Key: "projects/other/source/Day 1/private",
        LastModified: new Date("2027-01-01"),
      },
    ],
    dates,
  );
  assert.deepEqual(dates[prefix + "Day 1/"], {
    modified: "2026-12-03T11:00:00.000Z",
    timestampKind: "uploaded",
  });
});
test("empty folders show creation time; folder markers never override an actual upload", () => {
  const d = {};
  collectFolderDates(
    prefix,
    [
      { Key: prefix + "Empty/", LastModified: new Date("2026-12-03") },
      { Key: prefix + "Day 1/", LastModified: new Date("2026-12-03") },
      { Key: prefix + "Day 1/clip.mov", LastModified: new Date("2026-12-02") },
    ],
    d,
  );
  assert.equal(d[prefix + "Empty/"].timestampKind, "created");
  assert.equal(d[prefix + "Day 1/"].timestampKind, "uploaded");
  assert.equal(d[prefix + "Day 1/"].modified, "2026-12-02T00:00:00.000Z");
});
test("missing and invalid dates never produce invented timestamps; valid dates include the time zone", () => {
  assert.equal(formatUploadDate(null), null);
  assert.equal(formatUploadDate("bad-date"), null);
  const label = formatUploadDate("2026-12-03T11:00:00Z", "Asia/Kolkata");
  assert.match(label, /2026/);
  assert.match(label, /04:30/);
  assert.match(label, /IST|GMT\+5:30/);
});
let calls = [];
const mock = {
  send: async (cmd) => {
    calls.push(cmd.input);
    return calls.length === 1
      ? {
          Contents: [
            {
              Key: prefix + "Day 2/a.mov",
              LastModified: new Date("2026-12-01"),
            },
          ],
          IsTruncated: true,
          NextContinuationToken: "page2",
        }
      : {
          Contents: [
            {
              Key: prefix + "Day 2/b.wav",
              LastModified: new Date("2026-12-03"),
            },
          ],
          IsTruncated: false,
        };
  },
};
const load = Module._load;
Module._load = function (name, ...args) {
  if (name === "./b2") return { b2: mock, B2_BUCKET: "test-bucket" };
  return load.call(this, name, ...args);
};
const { sourceFolderDates } = require("../src/lib/source-folder-dates.ts");
Module._load = load;
test("metadata scan paginates once, shares concurrent requests, and serves cached folder dates", async () => {
  calls = [];
  const [a, b] = await Promise.all([
    sourceFolderDates(prefix),
    sourceFolderDates(prefix),
  ]);
  assert.deepEqual(a, b);
  assert.equal(a[prefix + "Day 2/"].modified, "2026-12-03T00:00:00.000Z");
  assert.equal(calls.length, 2);
  assert.equal(calls[1].ContinuationToken, "page2");
  assert.equal(calls[0].Prefix, prefix);
  await sourceFolderDates(prefix);
  assert.equal(calls.length, 2);
});
