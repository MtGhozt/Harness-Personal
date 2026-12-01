import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const BIN = resolve(import.meta.dirname, "..", "..", "bin");
const GIT_BASH = "C:\\Program Files\\Git\\bin\\bash.exe";

function project(features: { name: string; status: string }[]): string {
  const dir = mkdtempSync(join(tmpdir(), "harness-launcher-"));
  const list = { features: features.map((f, i) => ({ id: i + 1, ...f })) };
  writeFileSync(join(dir, "feature_list.json"), JSON.stringify(list), "utf8");
  return dir;
}

type Launcher = { name: string; run: (cwd: string, args: string[]) => { status: number | null; out: string } };

function wrap(cmd: string, pre: string[]) {
  return (cwd: string, args: string[]) => {
    const r = spawnSync(cmd, [...pre, ...args], { cwd, encoding: "utf8" });
    return { status: r.status, out: (r.stdout || "") + (r.stderr || "") };
  };
}

const launchers: Launcher[] = [];
if (process.platform === "win32") {
  launchers.push({ name: "harness.cmd", run: wrap("cmd.exe", ["/d", "/c", join(BIN, "harness.cmd")]) });
  launchers.push({
    name: "harness.ps1",
    run: wrap("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", join(BIN, "harness.ps1")]),
  });
  if (existsSync(GIT_BASH)) launchers.push({ name: "harness (sh)", run: wrap(GIT_BASH, [join(BIN, "harness").replace(/\\/g, "/")]) });
} else {
  launchers.push({ name: "harness (sh)", run: wrap("bash", [join(BIN, "harness")]) });
  if (spawnSync("pwsh", ["-v"]).status === 0)
    launchers.push({ name: "harness.ps1", run: wrap("pwsh", ["-NoProfile", "-File", join(BIN, "harness.ps1")]) });
}

for (const l of launchers) {
  test(`${l.name} resolves paths from the caller's cwd`, () => {
    const dir = project([{ name: "cwd-probe", status: "pending" }]);
    try {
      const r = l.run(dir, ["status"]);
      assert.match(r.out, /cwd-probe/);
      assert.equal(r.status, 0, r.out);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test(`${l.name} propagates a failing exit code`, () => {
    const dir = project([
      { name: "a", status: "in_progress" },
      { name: "b", status: "in_progress" },
    ]);
    try {
      const r = l.run(dir, ["status"]);
      assert.equal(r.status, 1, r.out);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}
