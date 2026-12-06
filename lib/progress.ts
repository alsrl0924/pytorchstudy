// Learning records, kept only in this browser (localStorage). Keyed by clusterId so a
// rebuilt question bank keeps the history.

export type Outcome = "correct" | "wrong" | "skipped";

export type Attempt = {
  at: string;
  outcome: Outcome;
  /** Short answers: true when the learner graded it (no automatic match). */
  selfGraded?: boolean;
  answer?: string;
};

export type QuestionProgress = {
  attempts: number;
  correct: number;
  wrong: number;
  skipped: number;
  last?: Outcome;
  history: Attempt[];
};

export type Preferences = { dark: boolean; fontScale: "normal" | "large" | "xlarge" };

export type SavedSession = {
  ids: string[];
  index: number;
  mode: "study" | "exam";
  title: string;
  savedAt: string;
};

export type ProgressStore = {
  version: 1;
  questions: Record<string, QuestionProgress>;
  preferences: Preferences;
  session?: SavedSession;
};

const KEY = "pytorch-study-progress-v1";
const HISTORY_LIMIT = 20;

export function emptyStore(): ProgressStore {
  return { version: 1, questions: {}, preferences: { dark: false, fontScale: "normal" } };
}

export function loadStore(): ProgressStore {
  if (typeof window === "undefined") return emptyStore();
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as ProgressStore;
    if (parsed?.version !== 1) return emptyStore();
    return { ...emptyStore(), ...parsed, preferences: { ...emptyStore().preferences, ...parsed.preferences } };
  } catch {
    return emptyStore();
  }
}

export function saveStore(store: ProgressStore): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    // storage full or blocked: the app keeps working for this visit
  }
}

export function recordAttempt(store: ProgressStore, clusterId: string, attempt: Attempt): ProgressStore {
  const current = store.questions[clusterId] ?? { attempts: 0, correct: 0, wrong: 0, skipped: 0, history: [] };
  const next: QuestionProgress = {
    attempts: current.attempts + (attempt.outcome === "skipped" ? 0 : 1),
    correct: current.correct + (attempt.outcome === "correct" ? 1 : 0),
    wrong: current.wrong + (attempt.outcome === "wrong" ? 1 : 0),
    skipped: current.skipped + (attempt.outcome === "skipped" ? 1 : 0),
    last: attempt.outcome,
    history: [attempt, ...current.history].slice(0, HISTORY_LIMIT),
  };
  return { ...store, questions: { ...store.questions, [clusterId]: next } };
}

/** Changes the outcome of the latest attempt (a short answer the learner re-graded). */
export function regradeLatest(store: ProgressStore, clusterId: string, outcome: "correct" | "wrong"): ProgressStore {
  const current = store.questions[clusterId];
  const latest = current?.history[0];
  if (!current || !latest || latest.outcome === outcome || latest.outcome === "skipped") return store;
  const next: QuestionProgress = {
    ...current,
    correct: current.correct + (outcome === "correct" ? 1 : -1),
    wrong: current.wrong + (outcome === "wrong" ? 1 : -1),
    last: outcome,
    history: [{ ...latest, outcome }, ...current.history.slice(1)],
  };
  return { ...store, questions: { ...store.questions, [clusterId]: next } };
}

/** Accuracy over graded attempts; "모르겠어요" counts as wrong. Null when nothing graded yet. */
export function accuracy(progress: QuestionProgress[] | QuestionProgress | undefined): number | null {
  const list = Array.isArray(progress) ? progress : progress ? [progress] : [];
  const correct = list.reduce((sum, item) => sum + item.correct, 0);
  const graded = list.reduce((sum, item) => sum + item.correct + item.wrong + item.skipped, 0);
  return graded ? Math.round((correct / graded) * 100) : null;
}

/** Wrong-answer note: the last graded result was wrong, or it was skipped as "모르겠어요". */
export function isInWrongNote(progress?: QuestionProgress): boolean {
  return progress?.last === "wrong" || progress?.last === "skipped";
}

/** Ever answered wrong or skipped, even if a later attempt was correct. */
export function everWrong(progress?: QuestionProgress): boolean {
  return (progress?.wrong ?? 0) + (progress?.skipped ?? 0) > 0;
}
