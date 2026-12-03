// Lists cluster IDs of one chapter for an explanation round (rounds go by chapter, not by
// exam date). Replaces `explanation-packet.mjs --select recent` for this project.
//
//   node scripts/select-round.mjs --part 1 [--limit 10] [--offset 0] [--list]
//       questions with no explanation file yet
//   node scripts/select-round.mjs --part 1 --rewrite [--limit 10] [--list]
//       questions whose explanation was reviewed before `currentGuideSince` (exam.config.json),
//       i.e. still on the old guide; rewritten ones drop out, so never use --offset here
//   node scripts/select-round.mjs --status     counts per chapter
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

import { loadExamConfig } from "./lib/exam-config.mjs";

const config = await loadExamConfig();
const bank = JSON.parse(await readFile(config.paths.questionBank, "utf8"));
const files = (await readdir(config.paths.structuredDir).catch(() => [])).filter((file) => file.endsWith(".json"));
const existing = new Set(files.map((file) => file.slice(0, -5)));
const since = config.currentGuideSince ?? null;
// Old-guide explanations: reviewed before the current guide's start date. Drafts count as in progress.
const oldGuide = new Set();
for (const file of files) {
  const review = JSON.parse(await readFile(path.join(config.paths.structuredDir, file), "utf8")).review ?? {};
  if (since && review.status === "reviewed" && String(review.checkedAt ?? "") < since) oldGuide.add(file.slice(0, -5));
}
const args = process.argv.slice(2);
const value = (name, fallback) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : fallback;
};

if (args.includes("--status")) {
  for (const part of bank.parts) {
    const questions = bank.questions.filter((question) => question.part === part.id);
    const done = questions.filter((question) => existing.has(question.clusterId)).length;
    const old = questions.filter((question) => oldGuide.has(question.clusterId)).length;
    const rewrite = since ? `, ${old} still on the guide before ${since}` : "";
    console.log(`${part.title}: ${done}/${questions.length} explanation files${rewrite}`);
  }
  process.exit(0);
}

const rewrite = args.includes("--rewrite");
if (rewrite && !since) throw new Error("--rewrite needs currentGuideSince (YYYY-MM-DD) in exam.config.json");
if (rewrite && args.includes("--offset")) throw new Error("--rewrite lists only unrewritten items; do not use --offset");
const part = Number(value("--part"));
if (!bank.parts.some((item) => item.id === part)) throw new Error(`--part must be one of ${bank.parts.map((item) => item.id).join(", ")}`);
const limit = Number(value("--limit", 200));
const offset = Number(value("--offset", 0));
const picked = bank.questions
  .filter((question) => question.part === part && (rewrite ? oldGuide.has(question.clusterId) : !existing.has(question.clusterId)))
  .slice(offset, offset + limit);
console.log(
  picked
    .map((question) => (args.includes("--list") ? `${question.clusterId}\tQ${question.number}\t${question.kind}` : question.clusterId))
    .join("\n"),
);
