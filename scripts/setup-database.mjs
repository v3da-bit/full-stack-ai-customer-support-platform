import { spawnSync } from "node:child_process";
// Existing db:push users are baselined only when their schema exactly matches.
function prisma(args) {
  return spawnSync("pnpm", ["--filter", "@ai-support/api", "exec", "prisma", ...args], { encoding: "utf8" });
}
let result = prisma(["migrate", "deploy"]);
if (result.status !== 0 && `${result.stdout}${result.stderr}`.includes("P3005")) {
  const diff = prisma(["migrate", "diff", "--from-schema-datasource", "prisma/schema.prisma", "--to-schema-datamodel", "prisma/schema.prisma", "--exit-code"]);
  if (diff.status !== 0) {
    console.error("Existing database differs from the initial schema. Review the migration manually; no data was reset.");
    process.exit(1);
  }
  const baseline = prisma(["migrate", "resolve", "--applied", "20261207000000_initial"]);
  if (baseline.status !== 0) { console.error(baseline.stderr); process.exit(1); }
  result = prisma(["migrate", "deploy"]);
}
process.stdout.write(result.stdout ?? "");
process.stderr.write(result.stderr ?? "");
process.exit(result.status ?? 1);
