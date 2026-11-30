import type { ExplanationMap, Question, QuestionBank } from "./types";
import { isInWrongNote, type ProgressStore } from "./progress";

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
  const [bank, explanations] = await Promise.all([
    fetchJson<QuestionBank>("/data/question-bank.json"),
    fetchJson<ExplanationMap>("/data/explanations.json", {}),
  ]);
  return { bank, explanations };
}

export type KindFilter = "all" | "choice" | "출력 예측" | "계산";

export type PoolOptions = {
  scope: "all" | `part:${number}` | `section:${string}`;
  kind: KindFilter;
  onlyWrong: boolean;
  unsolvedOnly: boolean;
  order: "number" | "random";
  count: number | "all";
};

export const defaultPoolOptions: PoolOptions = {
  scope: "all",
  kind: "all",
  onlyWrong: false,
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
    if (options.kind === "choice" && question.type !== "choice") return false;
    if ((options.kind === "출력 예측" || options.kind === "계산") && question.kind !== options.kind) return false;
    const progress = store.questions[question.clusterId];
    if (options.onlyWrong && !isInWrongNote(progress)) return false;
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
