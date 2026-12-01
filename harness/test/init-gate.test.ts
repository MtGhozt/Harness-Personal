import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..", "..");
const SDD = join(ROOT, "templates", "sdd");
const RUN = join(ROOT, "harness", "run.ts");

function sddProject(features: object[]): string {
  const dir = mkdtempSync(join(tmpdir(), "harness-gate-"));
  copyFileSync(join(SDD, "init.mjs"), join(dir, "init.mjs"));
  copyFileSync(join(SDD, "harness.config.json.example"), join(dir, "harness.config.json"));
  writeFileSync(join(dir, "feature_list.json"), JSON.stringify({ features }), "utf8");
  writeFileSync(join(dir, "AGENTS.md"), "# a\n", "utf8");
  writeFileSync(join(dir, "CHECKPOINTS.md"), "# c\n", "utf8");
  mkdirSync(join(dir, "progress"));
  writeFileSync(join(dir, "progress", "current.md"), "# p\n", "utf8");
  return dir;
}

function run(cmd: string, args: string[], cwd: string) {
  const r = spawnSync(cmd, args, { cwd, encoding: "utf8" });
  return { status: r.status, out: (r.stdout || "") + (r.stderr || "") };
}

test("init.mjs is green for a valid sdd project", () => {
  const dir = sddProject([{ id: 1, name: "f", sdd: true, status: "pending" }]);
  try {
    const r = run(process.execPath, ["init.mjs"], dir);
    assert.equal(r.status, 0, r.out);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("init.mjs is red when an sdd feature in spec_ready has no specs", () => {
  const dir = sddProject([{ id: 1, name: "f", sdd: true, status: "spec_ready" }]);
  try {
    const r = run(process.execPath, ["init.mjs"], dir);
    assert.equal(r.status, 1, r.out);
    assert.match(r.out, /specs[\\/]f[\\/]requirements\.md/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("init.mjs is red when a base file is missing", () => {
  const dir = sddProject([{ id: 1, name: "f", sdd: true, status: "pending" }]);
  rmSync(join(dir, "CHECKPOINTS.md"));
  try {
    const r = run(process.execPath, ["init.mjs"], dir);
    assert.equal(r.status, 1, r.out);
    assert.match(r.out, /CHECKPOINTS\.md/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("harness validate runs init.mjs through the template config", () => {
  const dir = sddProject([{ id: 1, name: "f", sdd: true, status: "pending" }]);
  try {
    const r = run(process.execPath, ["--experimental-strip-types", RUN, "validate"], dir);
    assert.equal(r.status, 0, r.out);
    assert.match(r.out, /init del proyecto en verde/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
