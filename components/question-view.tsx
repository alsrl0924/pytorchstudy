"use client";

import { useState } from "react";
import { Check, ChevronDown, FileCode2, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { CodeBlock } from "@/components/code-block";
import { StemText } from "@/components/stem-text";
import { CIRCLED, DIFFICULTY_LABEL } from "@/lib/data";
import type { Question, QuestionBank } from "@/lib/types";

export function kindBadgeClass(kind: Question["kind"]) {
  if (kind === "선다형") return "bg-primary text-primary-foreground";
  if (kind === "출력 예측") return "bg-sky-600 text-white dark:bg-sky-400 dark:text-sky-950";
  return "bg-indigo-600 text-white dark:bg-indigo-400 dark:text-indigo-950";
}

export function QuestionHead({
  question,
  bank,
  wrongCount,
}: {
  question: Question;
  bank: QuestionBank;
  wrongCount: number;
}) {
  const section = bank.sections.find((item) => item.id === question.section);
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Badge className={`rounded-lg ${kindBadgeClass(question.kind)}`}>{question.kind}</Badge>
        <Badge variant="secondary" className="rounded-lg">
          {["Ⅰ", "Ⅱ", "Ⅲ"][question.part - 1]}. {section?.title.replace(/^\d+\.\s*/, "")}
        </Badge>
        {question.difficulty && (
          <Badge variant="outline" className="rounded-lg" title="AI가 매긴 참고용 난이도">
            <span aria-hidden className="text-amber-500">{"★".repeat(question.difficulty)}</span>
            {DIFFICULTY_LABEL[question.difficulty]}
          </Badge>
        )}
        {wrongCount > 0 && (
          <Badge variant="destructive" className="rounded-lg">
            누적 오답 {wrongCount}회
          </Badge>
        )}
      </div>
      <div className="mb-5 flex min-w-0 items-start gap-3">
        <span className="shrink-0 text-lg font-black text-primary">Q{question.number}.</span>
        <h2 className="min-w-0 flex-1 break-keep text-lg leading-[1.7] font-bold tracking-[-0.018em] [overflow-wrap:anywhere] sm:text-xl">
          <StemText stem={question.stem} />
        </h2>
      </div>
      {question.code && <CodeBlock code={question.code} className="mb-5" />}
      <QuestionReference question={question} bank={bank} />
    </>
  );
}

/** 본문 코드나 앞 문제를 가리키는 문항: 원문 블록을 접어 두고 필요할 때 펼친다. */
function QuestionReference({ question, bank }: { question: Question; bank: QuestionBank }) {
  const [open, setOpen] = useState(false);
  const ref = question.ref;
  if (!ref) return null;
  const context = ref.context ? bank.contexts.find((item) => item.id === ref.context) : undefined;
  const previous = ref.question ? bank.questions.find((item) => item.id === ref.question) : undefined;
  const label = context ? context.label : previous ? `앞 문제: Q${previous.number}` : "";
  if (!label) return null;
  return (
    <div className="mb-5 rounded-2xl border border-border bg-secondary/40">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-bold"
      >
        <FileCode2 className="size-4 text-primary" />
        <span className="flex-1">{label}</span>
        <span className="text-xs font-semibold text-muted-foreground">{open ? "접기" : "펼쳐 보기"}</span>
        <ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="space-y-3 px-4 pb-4">
          {context && (
            <>
              <p className="text-xs leading-5 text-muted-foreground">
                교재 {context.page}쪽 원문입니다. 주석에 풀이 힌트가 들어 있을 수 있습니다.
              </p>
              <CodeBlock code={context.text} />
            </>
          )}
          {previous && (
            <>
              <p className="text-sm leading-6"><StemText stem={previous.stem} /></p>
              {previous.code && <CodeBlock code={previous.code} />}
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function ChoiceOptions({
  question,
  selected,
  revealed,
  onChoose,
}: {
  question: Question;
  selected?: number;
  revealed: boolean;
  onChoose: (value: number) => void;
}) {
  return (
    <div className="grid gap-3">
      {(question.options ?? []).map((option, index) => {
        const number = index + 1;
        const isSelected = selected === number;
        const isCorrect = revealed && question.answer === number;
        const isWrong = revealed && isSelected && question.answer !== number;
        return (
          <button
            key={`${question.id}-${number}`}
            type="button"
            disabled={revealed}
            aria-pressed={isSelected}
            onClick={() => onChoose(number)}
            className={`group flex items-start gap-3 rounded-2xl border p-4 text-left text-[0.9375rem] leading-6 transition-all disabled:cursor-default disabled:opacity-100 ${
              isCorrect
                ? "border-emerald-500 bg-emerald-50 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-100"
                : isWrong
                  ? "border-rose-400 bg-rose-50 text-rose-950 dark:bg-rose-950 dark:text-rose-100"
                  : revealed
                    ? "pointer-events-none border-border bg-background text-foreground"
                    : isSelected
                      ? "border-blue-600 bg-blue-100 text-blue-950 shadow-sm ring-2 ring-blue-200/70 dark:border-blue-400 dark:bg-blue-950/80 dark:text-blue-100 dark:ring-blue-900/70"
                      : "border-border hover:border-primary/45 hover:bg-accent/60"
            }`}
          >
            <span
              className={`grid size-7 shrink-0 place-items-center rounded-full border text-xs font-black ${
                isCorrect
                  ? "border-emerald-600 bg-emerald-600 text-white dark:border-emerald-400 dark:bg-emerald-400 dark:text-emerald-950"
                  : isWrong
                    ? "border-rose-500 bg-rose-500 text-white dark:border-rose-400 dark:bg-rose-400 dark:text-rose-950"
                    : isSelected
                      ? "border-blue-600 bg-blue-600 text-white dark:border-blue-400 dark:bg-blue-400 dark:text-blue-950"
                      : "border-border"
              }`}
            >
              {isCorrect ? <Check className="size-4" /> : isWrong ? <X className="size-4" /> : number}
            </span>
            <span className="min-w-0 [overflow-wrap:anywhere]">{option}</span>
          </button>
        );
      })}
    </div>
  );
}

export function shortPartLabel(question: Question, index: number) {
  const parts = question.answerParts ?? [];
  const part = parts[index];
  if (parts.length <= 1) return "내 답";
  return part?.label?.startsWith("(") ? `${part.label}` : `답 ${index + 1}`;
}

export function ShortAnswerInputs({
  question,
  values,
  revealed,
  partResults,
  onChange,
  onSubmit,
}: {
  question: Question;
  values: string[];
  revealed: boolean;
  partResults?: boolean[];
  onChange: (values: string[]) => void;
  onSubmit?: () => void;
}) {
  const parts = question.answerParts ?? [{ label: null, text: question.answerText ?? "" }];
  return (
    <div className="grid gap-3">
      {parts.length > 1 && (
        <p className="text-xs font-semibold text-muted-foreground">
          답이 {parts.length}개입니다. 순서대로 한 칸에 하나씩 쓰세요.
        </p>
      )}
      {parts.map((_, index) => {
        const result = partResults?.[index];
        return (
          <label key={index} className="grid gap-1.5">
            <span className="text-sm font-bold">{shortPartLabel(question, index)}</span>
            <Input
              value={values[index] ?? ""}
              disabled={revealed}
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
              placeholder={question.kind === "출력 예측" ? "출력 결과를 그대로 쓰세요" : "답을 쓰세요"}
              onChange={(event) => {
                const next = [...values];
                next[index] = event.target.value;
                onChange(next);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.nativeEvent.isComposing) onSubmit?.();
              }}
              className={`h-12 rounded-xl font-mono text-[0.9375rem] ${
                revealed && result === true
                  ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950"
                  : revealed && result === false
                    ? "border-amber-400 bg-amber-50 dark:bg-amber-950"
                    : ""
              }`}
            />
          </label>
        );
      })}
    </div>
  );
}

export { CIRCLED };
