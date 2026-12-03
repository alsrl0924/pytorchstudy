// 해설 파일을 하나씩 검사한다. 공유 데이터(public/data)를 고치지 않으므로
// 여러 작성자가 동시에 실행해도 안전하다.
//
//   node scripts/validate-structured-explanation.mjs <clusterId|파일 경로...>
//   node scripts/validate-structured-explanation.mjs --all
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

import { loadExamConfig } from "./lib/exam-config.mjs";
import { checkStructured } from "./lib/structured-explanation-checks.mjs";

const config = await loadExamConfig();
const { structuredDir } = config.paths;
const bank = JSON.parse(await readFile(config.paths.questionBank, "utf8"));
const questionById = new Map(bank.questions.map((question) => [question.id, question]));
const clusterById = new Map(bank.clusters.map((cluster) => [cluster.id, cluster]));

const args = process.argv.slice(2);
const targets = args.includes("--all")
  ? (await readdir(structuredDir)).filter((file) => file.endsWith(".json")).map((file) => path.join(structuredDir, file))
  : args.map((arg) => (/^[0-9a-f]{16}$/.test(arg) ? path.join(structuredDir, `${arg}.json`) : path.resolve(arg)));
if (!targets.length) throw new Error("검사할 문항군 ID나 파일 경로를 넘겨 주세요.");

let errorCount = 0;
for (const file of targets) {
  const name = path.basename(file, ".json");
  const errors = [];
  const warnings = [];
  let source;
  try {
    source = JSON.parse(await readFile(file, "utf8"));
  } catch (error) {
    errors.push({ clusterId: name, type: "invalid-json", message: error.message });
  }
  if (source) {
    const cluster = clusterById.get(source.clusterId);
    if (source.clusterId !== name) errors.push({ clusterId: name, type: "file-name-mismatch" });
    if (source.format !== 2) errors.push({ clusterId: name, type: "structured-format" });
    if (!cluster) {
      errors.push({ clusterId: name, type: "unknown-cluster" });
    } else {
      const questions = cluster.occurrenceIds.map((id) => questionById.get(id));
      const result = await checkStructured({
        clusterId: name,
        source,
        questions,
        representative: questionById.get(cluster.representativeId),
        publicRoot: config.paths.publicRoot,
        bannedPatterns: config.bannedPatterns,
        maxCoreParagraphs: config.maxCoreParagraphs,
      });
      errors.push(...result.errors);
      warnings.push(...result.warnings);

      const review = source.review ?? {};
      if (!["draft", "reviewed", "pilot"].includes(review.status)) {
        errors.push({ clusterId: name, type: "review-status" });
      }
      if (!Array.isArray(review.sources) || !review.sources.length) {
        errors.push({ clusterId: name, type: "review-sources" });
      } else if (!review.sources.some((item) => String(item).startsWith(config.sourceLabel))) {
        warnings.push({ clusterId: name, type: "review-source-label-missing", expected: config.sourceLabel });
      }
      const missing = cluster.occurrenceIds.filter((id) => !review.checkedOccurrences?.includes(id));
      if (missing.length) errors.push({ clusterId: name, type: "review-occurrences", missing });
    }
  }
  errorCount += errors.length;
  const status = errors.length ? "실패" : "통과";
  console.log(`${status} ${name} (오류 ${errors.length}, 경고 ${warnings.length})`);
  for (const item of [...errors, ...warnings]) {
    const detail = { ...item };
    delete detail.clusterId;
    console.log(`  - ${JSON.stringify(detail)}`);
  }
}
if (errorCount) process.exitCode = 1;
