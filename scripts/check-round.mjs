// Round-end checks in one command: `npm run check:round` (or `node scripts/check-round.mjs`).
// Runs the explanation validator, then the unit tests, type check and site build when the project has them,
// then any project checks listed in exam.config.json `roundChecks` ([name, command] pairs),
// then compares the files shared with the question-bank template.
// Prints one line per check (and the tail of any failing output); exits 1 if anything fails.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (file) => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null);
const config = readJson(path.join(root, "exam.config.json")) ?? {};
const pkg = readJson(path.join(root, "package.json")) ?? {};
const hasTests = existsSync(path.join(root, "tests")) && readdirSync(path.join(root, "tests")).some((name) => name.endsWith(".test.mjs"));

const checks = [["explanation validator", "node scripts/validate-structured-explanation.mjs --all"]];
if (hasTests) checks.push(["unit tests", "node --test tests/*.test.mjs"]);
for (const [name, command] of config.roundChecks ?? []) checks.push([name, command]);
if (existsSync(path.join(root, "tsconfig.json"))) checks.push(["type check", "npx tsc --noEmit"]);
if (pkg.scripts?.build) checks.push(["site build", "npm run build"]);

let failed = 0;
for (const [name, command] of checks) {
  const run = spawnSync(command, { cwd: root, shell: true, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const output = `${run.stdout ?? ""}${run.stderr ?? ""}`;
  let ok = run.status === 0;
  let detail = "";
  if (name === "unit tests") detail = [/ℹ pass \d+/, /ℹ fail \d+/].map((re) => (output.match(re) ?? [""])[0].replace("ℹ ", "")).join(", ");
  if (name === "explanation validator") {
    const pass = (output.match(/^통과 /gm) ?? []).length;
    const fail = (output.match(/^실패 /gm) ?? []).length;
    ok = ok && fail === 0;
    detail = `pass ${pass}, fail ${fail}`;
  }
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${detail.replace(/[, ]/g, "") ? ` (${detail})` : ""}`);
  if (!ok) {
    failed += 1;
    console.log(output.trim().split("\n").slice(-8).map((line) => `     ${line}`).join("\n"));
  }
}

// Template sync: shared docs must match the template copy (agent briefs compared without frontmatter).
const record = readJson(path.join(root, ".question-bank-template.json")) ?? {};
const template = process.env.QUESTION_BANK_TEMPLATE ?? record.templatePath;
const body = (text) => text.replace(/^---\n[\s\S]*?\n---\n+/, "").replace(/\r\n/g, "\n").trim();
const pairs = [
  ["docs/EXPLANATION_GUIDE.md", "docs/EXPLANATION_GUIDE.md"],
  ["docs/agents/explanation-writer.md", "agents/explanation-writer.md"],
  ["docs/agents/explanation-reviewer.md", "agents/explanation-reviewer.md"],
];
if (config.examId && template && existsSync(path.join(template, "profiles", config.examId, "EXAM_PROFILE.md"))) {
  pairs.push(["docs/EXAM_PROFILE.md", `profiles/${config.examId}/EXAM_PROFILE.md`]);
}
if (!template || !existsSync(template)) {
  console.log(`SKIP template sync (template folder not found; set QUESTION_BANK_TEMPLATE or templatePath in .question-bank-template.json)`);
} else {
  const drift = pairs.filter(([app, tpl]) => {
    const mine = path.join(root, app);
    const other = path.join(template, tpl);
    return !existsSync(mine) || !existsSync(other) || body(readFileSync(mine, "utf8")) !== body(readFileSync(other, "utf8"));
  });
  console.log(`${drift.length ? "FAIL" : "OK  "} template sync (${pairs.length - drift.length}/${pairs.length} same)`);
  for (const [app, tpl] of drift) console.log(`     differs: ${app} <> ${path.join(template, tpl)}`);
  if (drift.length) failed += 1;
}

console.log(failed ? `\n${failed} check(s) failed.` : "\nAll round checks passed.");
process.exit(failed ? 1 : 0);
