// 프로젝트 루트의 exam.config.json을 읽어 경로와 시험별 설정을 돌려준다.
// 값이 없으면 netstudy와 같은 기본 배치를 쓴다.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const defaults = {
  examId: "exam",
  examName: "기출 문제은행",
  profile: "docs/EXAM_PROFILE.md",
  questionBank: "public/data/question-bank.json",
  explanations: "public/data/explanations.json",
  structuredDir: "source-data/explanations",
  publicRoot: "public",
  figureDir: "public/explanation-figures",
  packetDir: "tmp/explanation-packets",
  referenceExample: "docs/examples/explanation-example.json",
  sourceLabel: "교사용 PDF 원문",
  extraBannedPatterns: [],
  // 이날(YYYY-MM-DD) 이후 검토한 해설은 현재 지침을 따른 것으로 보고 다시 쓰기 선택에서 뺀다.
  currentGuideSince: null,
  // core 문단 수 상한. 단계·이름표가 많은 초심자용 시험은 프로필과 함께 늘린다.
  maxCoreParagraphs: 4,
};

// scripts/lib/에서 두 단계 위가 프로젝트 루트다.
export const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

export async function loadExamConfig(root = projectRoot) {
  const configFile = path.resolve(root, process.env.EXAM_CONFIG || "exam.config.json");
  const raw = process.env.EXAM_CONFIG
    ? await readFile(configFile, "utf8")
    : await readFile(configFile, "utf8").catch(() => null);
  const config = { ...defaults, ...(raw ? JSON.parse(raw) : {}) };
  const resolve = (relative) => path.join(root, relative);
  return {
    ...config,
    root,
    paths: {
      questionBank: resolve(config.questionBank),
      explanations: config.explanations ? resolve(config.explanations) : null,
      structuredDir: resolve(config.structuredDir),
      publicRoot: resolve(config.publicRoot),
      figureDir: resolve(config.figureDir),
      packetDir: resolve(config.packetDir),
    },
    bannedPatterns: config.extraBannedPatterns.map((source) => new RegExp(source)),
  };
}
