import { run } from "./src/cli.ts";

try {
  run(process.argv.slice(2));
} catch (e) {
  console.error(`\x1b[31m[ERROR]\x1b[0m ${(e as Error).message}`);
  process.exit(1);
}
