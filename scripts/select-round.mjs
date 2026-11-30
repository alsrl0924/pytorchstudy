// Lists cluster IDs of one chapter that have no explanation file yet (rounds go by chapter,
// not by exam date). Replaces `explanation-packet.mjs --select recent` for this project.
//
//   node scripts/select-round.mjs --part 1 [--limit 10] [--offset 0] [--list]
//   node scripts/select-round.mjs --part 1 --status     counts done / missing per chapter
import { readFile, readdir } from "node:fs/promises";

import { loadExamConfig } from "./lib/exam-config.mjs";

const config = await loadExamConfig();
const bank = JSON.parse(await readFile(config.paths.questionBank, "utf8"));
const existing = new Set(
  (await readdir(config.paths.structuredDir).catch(() => [])).filter((file) => file.endsWith(".json")).map((file) => file.slice(0, -5)),
);
const args = process.argv.slice(2);
const value = (name, fallback) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : fallback;
};

if (args.includes("--status")) {
  for (const part of bank.parts) {
    const questions = bank.questions.filter((question) => question.part === part.id);
    const done = questions.filter((question) => existing.has(question.clusterId)).length;
    console.log(`${part.title}: ${done}/${questions.length} explanation files`);
  }
  process.exit(0);
}

const part = Number(value("--part"));
if (!bank.parts.some((item) => item.id === part)) throw new Error(`--part must be one of ${bank.parts.map((item) => item.id).join(", ")}`);
const limit = Number(value("--limit", 200));
const offset = Number(value("--offset", 0));
const picked = bank.questions
  .filter((question) => question.part === part && !existing.has(question.clusterId))
  .slice(offset, offset + limit);
console.log(
  picked
    .map((question) => (args.includes("--list") ? `${question.clusterId}\tQ${question.number}\t${question.kind}` : question.clusterId))
    .join("\n"),
);
