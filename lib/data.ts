import type { Difficulty, DifficultyData, ExplanationMap, Question, QuestionBank } from "./types";
import { everWrong, isInWrongNote, type ProgressStore } from "./progress";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

async function fetchJson<T>(path: string, fallback?: T): Promise<T> {
  const response = await fetch(`${base}${path}`, { cache: "no-cache" });
  if (!response.ok) {
    if (fallback !== undefined) return fallback;
    throw new Error(`${path}: ${response.status}`);
  }
  return (await response.json()) as T;
}

/** Explanations come from the template build (scripts/build-explanations.mjs), keyed by clusterId. */
export async function loadData(): Promise<{ bank: QuestionBank; explanations: ExplanationMap }> {
  const [bank, explanations, difficulty] = await Promise.all([
    fetchJson<QuestionBank>("/data/question-bank.json"),
    fetchJson<ExplanationMap>("/data/explanations.json", {}),
    fetchJson<DifficultyData | null>("/data/difficulty.json", null),
  ]);
  if (difficulty) {
    for (const question of bank.questions) question.difficulty = difficulty.levels[question.id];
  }
  return { bank, explanations };
}

export type KindId = "choice" | "출력 예측" | "계산";
/** Chosen question types; an empty list means every type. */
export type KindFilter = KindId[];

/** Chosen difficulty levels; an empty list means every level. */
export type LevelFilter = Difficulty[];

export const DIFFICULTY_LABEL: Record<Difficulty, string> = { 1: "기초", 2: "표준", 3: "응용", 4: "고난도" };

export type PoolOptions = {
  scope: "all" | `part:${number}` | `section:${string}`;
  kind: KindFilter;
  level: LevelFilter;
  onlyWrong: boolean;
  /** Ever answered wrong or skipped, even if later answered correctly. */
  everWrong: boolean;
  /** Only questions answered wrong (skips included) at least this many times; 0 = off. */
  minWrong: number;
  unsolvedOnly: boolean;
  order: "number" | "random";
  count: number | "all";
};

export const defaultPoolOptions: PoolOptions = {
  scope: "all",
  kind: [],
  level: [],
  onlyWrong: false,
  everWrong: false,
  minWrong: 0,
  unsolvedOnly: false,
  order: "number",
  count: "all",
};

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function filterPool(bank: QuestionBank, store: ProgressStore, options: PoolOptions): Question[] {
  return bank.questions.filter((question) => {
    if (options.scope.startsWith("part:") && question.part !== Number(options.scope.slice(5))) return false;
    if (options.scope.startsWith("section:") && question.section !== options.scope.slice(8)) return false;
    if (options.kind.length && !options.kind.includes(question.type === "choice" ? "choice" : (question.kind as KindId))) return false;
    if (options.level.length && !(question.difficulty && options.level.includes(question.difficulty))) return false;
    const progress = store.questions[question.clusterId];
    if (options.onlyWrong && !isInWrongNote(progress)) return false;
    if (options.everWrong && !everWrong(progress)) return false;
    if (options.minWrong && (progress?.wrong ?? 0) + (progress?.skipped ?? 0) < options.minWrong) return false;
    if (options.unsolvedOnly && progress && progress.history.length > 0) return false;
    return true;
  });
}

export function buildSessionIds(bank: QuestionBank, store: ProgressStore, options: PoolOptions): string[] {
  const pool = filterPool(bank, store, options);
  const ordered = options.order === "random" ? shuffle(pool) : pool;
  const limited = options.count === "all" ? ordered : ordered.slice(0, options.count);
  return limited.map((question) => question.id);
}

export const CIRCLED = ["①", "②", "③", "④", "⑤"];

export function answerLabel(question: Question): string {
  if (question.type === "choice") {
    const index = (question.answer ?? 1) - 1;
    return `정답 ${CIRCLED[index]} ${question.options?.[index] ?? ""}`;
  }
  return `정답 ${question.answerText ?? ""}`;
}
