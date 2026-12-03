// 4영역 해설 파일(source-data/explanations/<clusterId>.json)을 모아 앱이 읽는
// public/data/explanations.json을 만든다. 공용 문제은행 템플릿의 합치기 담당 스크립트다.
//
//   node scripts/build-explanations.mjs                 검수 완료(reviewed·pilot)만 공개
//   node scripts/build-explanations.mjs --include-draft  draft도 넣는다(로컬 미리보기 전용, 배포 금지)
//
// 파일마다 validate-structured-explanation.mjs와 같은 검사를 하고, 오류가 하나라도 있으면
// 결과 파일을 쓰지 않고 종료 코드 1로 끝낸다.
import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { loadExamConfig } from "./lib/exam-config.mjs";
import { checkStructured } from "./lib/structured-explanation-checks.mjs";

const PUBLISHED = new Set(["reviewed", "pilot"]);
const includeDraft = process.argv.includes("--include-draft");
const config = await loadExamConfig();
const bank = JSON.parse(await readFile(config.paths.questionBank, "utf8"));
const questionById = new Map(bank.questions.map((question) => [question.id, question]));
const clusterById = new Map(bank.clusters.map((cluster) => [cluster.id, cluster]));
const files = (await readdir(config.paths.structuredDir).catch(() => []))
  .filter((file) => file.endsWith(".json"))
  .sort();

const marks = ["①", "②", "③", "④", "⑤"];
const plain = (value) => String(value ?? "").replace(/\*\*|`/g, "");
const singleLine = (value) => String(value ?? "").replace(/\s+/g, " ").trim();
const legacyOptions = (items) => items.map((item, index) => `${marks[index]} ${item.verdict}. ${plain(item.text)}`);

const explanations = {};
const problems = [];
const counts = { files: files.length, published: 0, draftSkipped: 0, draftIncluded: 0 };

for (const file of files) {
  const clusterId = path.basename(file, ".json");
  let source;
  try {
    source = JSON.parse(await readFile(path.join(config.paths.structuredDir, file), "utf8"));
  } catch (error) {
    problems.push({ clusterId, type: "invalid-json", message: error.message });
    continue;
  }
  const cluster = clusterById.get(clusterId);
  if (source.clusterId !== clusterId) problems.push({ clusterId, type: "file-name-mismatch" });
  if (!cluster) {
    problems.push({ clusterId, type: "unknown-cluster" });
    continue;
  }
  const questions = cluster.occurrenceIds.map((id) => questionById.get(id));
  const representative = questionById.get(cluster.representativeId);
  const { errors } = await checkStructured({
    clusterId,
    source,
    questions,
    representative,
    publicRoot: config.paths.publicRoot,
    bannedPatterns: config.bannedPatterns,
    maxCoreParagraphs: config.maxCoreParagraphs,
  });
  problems.push(...errors);
  const review = source.review ?? {};
  const missing = cluster.occurrenceIds.filter((id) => !review.checkedOccurrences?.includes(id));
  if (missing.length) problems.push({ clusterId, type: "review-occurrences", missing });
  if (!Array.isArray(review.sources) || !review.sources.length) problems.push({ clusterId, type: "review-sources" });
  if (errors.length || missing.length) continue;

  if (!PUBLISHED.has(review.status)) {
    if (!includeDraft) {
      counts.draftSkipped += 1;
      continue;
    }
    counts.draftIncluded += 1;
  } else {
    counts.published += 1;
  }

  // 그림을 고치면 주소가 바뀌도록 내용 해시를 붙여 브라우저·서비스 워커 캐시를 피한다.
  let core = source.core;
  if (core.figure) {
    const bytes = await readFile(path.join(config.paths.publicRoot, core.figure.src.replace(/^\.\//, "").replace(/\?.*$/, "")));
    const version = createHash("sha256").update(bytes).digest("hex").slice(0, 10);
    core = { ...core, figure: { ...core.figure, src: `${core.figure.src.replace(/\?.*$/, "")}?v=${version}` } };
  }
  const occurrenceOptions = source.occurrenceOptions ?? {};
  explanations[clusterId] = {
    title: singleLine(representative.stem),
    // 아래 세 항목은 새 형식이 없는 화면(이전 방식)과 타입을 위한 요약본이다. 화면은 structured를 우선 쓴다.
    rationale: source.summary.map(plain).join(" "),
    optionExplanations: legacyOptions(source.options),
    occurrenceOptionExplanations: Object.fromEntries(
      cluster.occurrenceIds.map((id) => [id, legacyOptions(occurrenceOptions[id] ?? source.options)]),
    ),
    concept: core.paragraphs.map(plain).join("\n"),
    structured: {
      ...(source.textFormat ? { textFormat: source.textFormat } : {}),
      negativeQuestion: source.negativeQuestion,
      ...(source.occurrenceNegativeQuestion ? { occurrenceNegativeQuestion: source.occurrenceNegativeQuestion } : {}),
      summary: source.summary,
      options: source.options,
      ...(source.occurrenceOptions ? { occurrenceOptions } : {}),
      core,
      prerequisites: source.prerequisites,
    },
    answer: representative.answer,
    reviewStatus: review.status,
    sourceNote: `상세 해설 · ${review.status === "draft" ? "검수 전 초안" : "원문·공식 자료 대조 완료"} · ${representative.sourceFile} · Q${representative.number}`,
  };
}

if (problems.length) {
  console.error(`해설 검사 오류 ${problems.length}건. public/data/explanations.json을 바꾸지 않았습니다.`);
  for (const problem of problems.slice(0, 40)) console.error(`  - ${JSON.stringify(problem)}`);
  process.exit(1);
}

const output = path.join(config.paths.publicRoot, "data", "explanations.json");
await writeFile(output, JSON.stringify(explanations) + "\n", "utf8");
const totalClusters = bank.clusters.length;
console.log(
  [
    `해설 파일 ${counts.files}개 · 공개 ${counts.published}개`,
    counts.draftSkipped ? `초안 제외 ${counts.draftSkipped}개` : "",
    counts.draftIncluded ? `초안 포함 ${counts.draftIncluded}개(로컬 미리보기 전용, 이대로 배포하지 마세요)` : "",
    `전체 문항군 ${totalClusters}개 중 ${Object.keys(explanations).length}개에 해설 (${((Object.keys(explanations).length / totalClusters) * 100).toFixed(1)}%)`,
  ]
    .filter(Boolean)
    .join(" · "),
);
console.log(`→ ${path.relative(config.root, output).replaceAll("\\", "/")}`);
