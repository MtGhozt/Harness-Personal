import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PATHS } from "./config.ts";

export interface SpecInfo {
  name: string;
  requirementsPath: string;
  designPath: string;
  tasksPath: string;
  exists: boolean;
  requirements: { ids: string[] };
  tasks: { id: string; done: boolean; line: string }[];
  allTasksDone: boolean;
}

export function specDir(name: string): string {
  return resolve(PATHS.specsDir, name);
}

export function readSpec(name: string): SpecInfo {
  const dir = specDir(name);
  const req = resolve(dir, "requirements.md");
  const des = resolve(dir, "design.md");
  const task = resolve(dir, "tasks.md");
  const exists = existsSync(req) && existsSync(des) && existsSync(task);
  const info: SpecInfo = {
    name,
    requirementsPath: req,
    designPath: des,
    tasksPath: task,
    exists,
    requirements: { ids: [] },
    tasks: [],
    allTasksDone: true,
  };
  if (existsSync(req)) {
    const txt = readFileSync(req, "utf8");
    info.requirements.ids = [...txt.matchAll(/^##\s*(R\d+)/gm)].map((m) => m[1]);
  }
  if (existsSync(task)) {
    const txt = readFileSync(task, "utf8");
    const tasks: SpecInfo["tasks"] = [];
    let allDone = true;
    for (const line of txt.split("\n")) {
      const m = line.match(/^- \[( |x|X)\]\s*(T\d+)/);
      if (m) {
        const done = m[1].toLowerCase() === "x";
        tasks.push({ id: m[2], done, line: line.trim() });
        if (!done) allDone = false;
      }
    }
    info.tasks = tasks;
    info.allTasksDone = tasks.length > 0 && allDone;
  }
  return info;
}
