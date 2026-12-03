// 해설 작성용 작업 묶음(packet)을 만든다. 공유 데이터는 읽기만 한다.
//
//   node scripts/explanation-packet.mjs <clusterId...>
//   node scripts/explanation-packet.mjs --compact <clusterId...>
//     → compact/<clusterId>.json; 모든 문항 정보 보존, 그림 목록은 공통 색인으로 분리
//     → tmp/explanation-packets/<clusterId>.json 생성
//   node scripts/explanation-packet.mjs --select recent [--limit N] [--offset K] [--list]
//     → 최신 회차부터 거꾸로, 회차 안에서는 문제 번호 순으로 아직 해설 파일이 없는 문항군 ID를 출력
//       (--list를 붙이면 회차·번호·등급과 함께 출력)
//   node scripts/explanation-packet.mjs --select grade:S|A|B|C [--limit N] [--offset K]
//     → 아직 해설 파일이 없는 해당 등급 문항군 ID를 출제 빈도 높은 순으로 출력
//   node scripts/explanation-packet.mjs --select exam:YYYY-MM-DD [--list]
//     → 다시 쓰기용: 그 회차가 가장 최근 출제인 문항군을 해설 유무와 상관없이 문제 번호 순으로 출력
//       (더 최근 회차에도 나온 문항군은 그 회차에서 다룬다. --list에는 기존 해설 유무도 표시)
//       기준일(--since 또는 exam.config.json의 currentGuideSince)이 있으면 그날 이후 검토한 해설은 뺀다.
//   node scripts/explanation-packet.mjs --select rewrite:grade:S|A|B|C [--limit N] [--offset K] [--list]
//     → 다시 쓰기용: 해당 등급에서 기준일 전에 검토한 기존 해설을 출제 빈도 높은 순으로 출력(기준일 필수)
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { loadExamConfig } from "./lib/exam-config.mjs";
import { expectedVerdict, looksNegative, sameOptions } from "./lib/structured-explanation-checks.mjs";

const config = await loadExamConfig();
const { root } = config;
const bank = JSON.parse(await readFile(config.paths.questionBank, "utf8"));
// 기존 해설(이전 형식)은 없을 수도 있다. 있으면 참고용으로만 작업 묶음에 넣는다.
const explanations = config.paths.explanations
  ? JSON.parse(await readFile(config.paths.explanations, "utf8").catch(() => "{}"))
  : {};

const questionById = new Map(bank.questions.map((question) => [question.id, question]));
const clusterById = new Map(bank.clusters.map((cluster) => [cluster.id, cluster]));
const existing = new Set(
  (await readdir(config.paths.structuredDir).catch(() => []))
    .filter((file) => file.endsWith(".json"))
    .map((file) => file.replace(/\.json$/, "")),
);

const args = process.argv.slice(2);
const option = (name) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
};

if (args.includes("--select")) {
  const target = option("--select");
  const limit = Number(option("--limit") ?? 20);
  const offset = Number(option("--offset") ?? 0);
  let picked;
  // 같은 문항군이 여러 회차에 나왔으면 가장 최근 회차의 위치에서 한 번만 센다.
  const latestFirst = () => {
    const seen = new Set();
    const ordered = [];
    for (const exam of [...bank.exams].sort((left, right) => right.date.localeCompare(left.date))) {
      for (const questionId of exam.questionIds) {
        const question = questionById.get(questionId);
        if (seen.has(question.clusterId)) continue;
        seen.add(question.clusterId);
        ordered.push(question);
      }
    }
    return ordered;
  };
  // 다시 쓰기 기준일: 이날 이후 검토한 해설은 현재 지침을 따른 것으로 보고 다시 쓰지 않는다.
  const since = option("--since") ?? config.currentGuideSince ?? null;
  if (since && !/^\d{4}-\d{2}-\d{2}$/.test(since)) throw new Error(`${since}: 기준일은 YYYY-MM-DD 형식이어야 합니다.`);
  const checkedAt = async (clusterId) => {
    const file = path.join(config.paths.structuredDir, `${clusterId}.json`);
    return JSON.parse(await readFile(file, "utf8")).review?.checkedAt ?? "";
  };
  const isCurrent = async (clusterId) => Boolean(since) && existing.has(clusterId) && (await checkedAt(clusterId)) >= since;
  const keepAsync = async (items, test) => (await Promise.all(items.map(test))).map((ok, index) => ok && items[index]).filter(Boolean);
  if (target === "recent") {
    picked = latestFirst()
      .filter((question) => !existing.has(question.clusterId))
      .slice(offset, offset + limit);
  } else if (/^exam:\d{4}-\d{2}-\d{2}$/.test(target ?? "")) {
    const date = target.slice(5);
    if (!bank.exams.some((exam) => exam.date === date)) throw new Error(`${date}: 회차가 없습니다.`);
    picked = await keepAsync(
      latestFirst().filter((question) => question.examDate === date),
      async (question) => !(await isCurrent(question.clusterId)),
    );
  } else if (/^rewrite:grade:[SABC]$/.test(target ?? "")) {
    if (!since) throw new Error("rewrite:grade에는 기준일(--since YYYY-MM-DD 또는 currentGuideSince)이 필요합니다.");
    const grade = target.slice(-1);
    const latest = new Map(latestFirst().map((question) => [question.clusterId, question]));
    const candidates = bank.clusters
      .filter((cluster) => cluster.grade === grade && existing.has(cluster.id))
      .sort((left, right) => right.totalCount - left.totalCount || left.id.localeCompare(right.id));
    picked = (await keepAsync(candidates, async (cluster) => !(await isCurrent(cluster.id))))
      .slice(offset, offset + limit)
      .map((cluster) => latest.get(cluster.id));
  } else if (/^grade:[SABC]$/.test(target ?? "")) {
    const grade = target.slice(-1);
    picked = bank.clusters
      .filter((cluster) => cluster.grade === grade && !existing.has(cluster.id))
      .sort((left, right) => right.totalCount - left.totalCount || left.id.localeCompare(right.id))
      .slice(offset, offset + limit)
      .map((cluster) => questionById.get(cluster.representativeId));
  } else {
    throw new Error("--select 값은 recent, grade:S|A|B|C, exam:YYYY-MM-DD, rewrite:grade:S|A|B|C 중 하나여야 합니다.");
  }
  console.log(
    picked
      .map((question) =>
        args.includes("--list")
          ? `${question.clusterId}\t${question.examDate} Q${question.number}\t${clusterById.get(question.clusterId).grade}${
              existing.has(question.clusterId) ? "\texisting" : ""
            }`
          : question.clusterId,
      )
      .join("\n"),
  );
  process.exit(0);
}

const ids = args.filter((arg) => /^[0-9a-f]{16}$/.test(arg));
if (!ids.length) throw new Error("문항군 ID(16자리)를 하나 이상 넘겨 주세요.");
await mkdir(config.paths.packetDir, { recursive: true });
const figures = (await readdir(config.paths.figureDir).catch(() => [])).filter((file) => file.endsWith(".svg"));
const compact = args.includes("--compact");
const outputDir = compact ? path.join(config.paths.packetDir, "compact") : config.paths.packetDir;
if (compact) {
  await mkdir(outputDir, { recursive: true });
  await writeFile(path.join(outputDir, "figure-index.json"), JSON.stringify(figures.map((file) => `./explanation-figures/${file}`), null, 2) + "\n", "utf8");
}
const toProjectPath = (file) => path.relative(root, file).replaceAll("\\", "/");

for (const clusterId of ids) {
  const cluster = clusterById.get(clusterId);
  if (!cluster) throw new Error(`${clusterId}: 문항군이 없습니다.`);
  const representative = questionById.get(cluster.representativeId);
  const occurrences = cluster.occurrenceIds.map((id) => questionById.get(id));
  const explanation = explanations[clusterId];
  const packet = {
    exam: config.examName,
    clusterId,
    grade: cluster.grade,
    totalCount: cluster.totalCount,
    representativeId: cluster.representativeId,
    sameOptionsAcrossOccurrences: occurrences.every((question) => sameOptions(question, representative)),
    note: "stem과 options의 \\n은 원문 줄바꿈 흔적이다. 문제 원문은 고치지 않는다. negativeQuestion·expectedVerdicts는 자동 추정이므로 질문을 직접 읽고 판단한다. sourceAnswer는 원문 답이며, acceptedAnswers·sourceStemNote는 출처의 인정 정답과 원문 공지다. acceptedAnswers에 맞추어 기술 O/X를 조작하지 않는다.",
    occurrences: occurrences.map((question) => ({
      id: question.id,
      examDate: question.examDate,
      round: question.round,
      number: question.number,
      subject: question.subject,
      stem: question.stem,
      options: question.options,
      answer: question.answer,
      sourceAnswer: question.sourceAnswer ?? question.answer,
      ...(question.answerCorrectionNote ? { answerCorrectionNote: question.answerCorrectionNote } : {}),
      ...(question.acceptedAnswers ? { acceptedAnswers: question.acceptedAnswers } : {}),
      ...(question.sourceStemNote ? { sourceStemNote: question.sourceStemNote } : {}),
      negativeQuestion: looksNegative(question.stem),
      expectedVerdicts: question.options.map((_, index) => expectedVerdict(question, index)),
      sourceFile: question.sourceFile,
      sourceAssets: (question.sourceAssets ?? []).map((asset) => ({
        file: toProjectPath(path.join(config.paths.publicRoot, asset.src.replace(/^\.\//, ""))),
        width: asset.width,
        height: asset.height,
        page: asset.page,
        sha256: asset.sha256,
        transcriptionFile: `source-data/transcriptions/${asset.sha256}.txt`,
      })),
      ...(question.sourceAssetTexts ? { sourceAssetTexts: question.sourceAssetTexts } : {}),
    })),
    ...(explanation
      ? {
          currentExplanation: {
            sourceNote: explanation.sourceNote,
            rationale: explanation.rationale,
            options:
              explanation.occurrenceOptionExplanations?.[cluster.representativeId] ?? explanation.optionExplanations,
            concept: explanation.concept,
          },
        }
      : {}),
    structuredFile: toProjectPath(path.join(config.paths.structuredDir, `${clusterId}.json`)),
    structuredFileExists: existing.has(clusterId),
    availableFigures: figures.map((file) => `./explanation-figures/${file}`),
  };
  // 보조 그림 목록만 이동한다. 원문·정답·모든 출제본·주의 사항은 유지한다.
  if (compact) {
    delete packet.availableFigures;
    packet.figureIndexFile = toProjectPath(path.join(outputDir, "figure-index.json"));
  }
  const output = path.join(outputDir, `${clusterId}.json`);
  await writeFile(output, JSON.stringify(packet, null, 2) + "\n", "utf8");
  console.log(toProjectPath(output));
}
