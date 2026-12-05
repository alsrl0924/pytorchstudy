export type QuestionKind = "선다형" | "출력 예측" | "계산";

export type AnswerPart = { label: string | null; text: string };

export type QuestionRef = { question?: string; context?: string };

export type Question = {
  id: string;
  clusterId: string;
  number: number;
  part: number;
  section: string;
  kind: QuestionKind;
  type: "choice" | "short";
  stem: string;
  code?: string;
  ref?: QuestionRef;
  options?: string[];
  answer?: number;
  answerText?: string;
  answerParts?: AnswerPart[];
  sourceExplanation: string;
  sourceFile: string;
  page: number;
  /** 1 기초 · 2 표준 · 3 응용 · 4 고난도, from public/data/difficulty.json */
  difficulty?: Difficulty;
};

export type Difficulty = 1 | 2 | 3 | 4;

export type DifficultyData = {
  labels: Record<string, string>;
  criteria: Record<string, string>;
  levels: Record<string, Difficulty>;
};

export type Context = { id: string; label: string; page: number; kind: "code" | "table"; text: string };

export type QuestionBank = {
  meta: {
    examId: string;
    examName: string;
    generatedAt: string;
    sourceFile: string;
    sourceLabel: string;
    questions: number;
    choice: number;
    short: number;
  };
  parts: { id: number; title: string }[];
  sections: { id: string; part: number; title: string }[];
  contexts: Context[];
  questions: Question[];
};

export type ExplanationTable = { caption: string; columns: string[]; rows: string[][] };

/** Template format 2 (choice) and its short-answer variant without options. */
export type StructuredExplanation = {
  textFormat?: "markdown";
  negativeQuestion?: boolean;
  summary: string[];
  options?: { verdict: "O" | "X"; text: string }[];
  core: {
    paragraphs: string[];
    table?: ExplanationTable;
    figure?: { src: string; width: number; height: number; alt: string; caption?: string };
  };
  prerequisites: { term: string; description: string; relation: string }[];
};

export type ExplanationEntry = { structured: StructuredExplanation; reviewStatus?: string };

export type ExplanationMap = Record<string, ExplanationEntry>;
