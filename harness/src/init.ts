import { spawnSync } from "node:child_process";
import { REPO, config } from "./config.ts";

export interface InitResult {
  code: number | null;
  ok: boolean;
  output: string;
  skipped: boolean;
}

/**
 * Runs the project's init/verification command, configured via `config.init`.
 * If the command is empty, or the command cannot be spawned (e.g. not
 * installed), the gate is skipped (not failed) so projects without a working
 * init hook still function. A command that runs and exits non-zero is a real
 * failure.
 */
export function runInit(): InitResult {
  if (!config.init.command) {
    return { code: null, ok: false, output: "init no configurado (config.init vacío)", skipped: true };
  }
  const r = spawnSync(config.init.command, config.init.args, { encoding: "utf8", cwd: REPO });
  if (r.error) {
    return {
      code: null,
      ok: false,
      output: `No se pudo ejecutar init (${r.error.message}). ¿comando disponible en PATH?`,
      skipped: true,
    };
  }
  return { code: r.status, ok: r.status === 0, output: (r.stdout || "") + (r.stderr || ""), skipped: false };
}

