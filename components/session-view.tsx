"use client";

import { useMemo, useRef, useState } from "react";
import { BookOpenCheck, ChevronLeft, ChevronRight, CircleHelp, ClipboardCheck, Home, ListChecks } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ExplanationPanel, type PanelResult } from "@/components/explanation-panel";
import { ChoiceOptions, QuestionHead, ReferencePeek, ShortAnswerInputs, hasReference } from "@/components/question-view";
import { StemText } from "@/components/stem-text";
import { gradeShort } from "@/lib/grade-short";
import type { ExplanationMap, Question, QuestionBank } from "@/lib/types";
import type { Attempt, ProgressStore } from "@/lib/progress";

export type SessionSpec = { ids: string[]; mode: "study" | "exam"; title: string; startIndex?: number };

type ItemState = {
  selected?: number;
  inputs: string[];
  revealed: boolean;
  skipped: boolean;
  auto: boolean;
  partResults: boolean[];
  selfGrade?: "correct" | "wrong";
  recorded: boolean;
};

const blank = (): ItemState => ({ inputs: [], revealed: false, skipped: false, auto: false, partResults: [], recorded: false });

function toPanel(question: Question, item: ItemState): PanelResult {
  return question.type === "choice"
    ? { kind: "choice", selected: item.selected, skipped: item.skipped }
    : { kind: "short", skipped: item.skipped, inputs: item.inputs, auto: item.auto, partResults: item.partResults, selfGrade: item.selfGrade };
}

function hasAnswer(question: Question, item: ItemState) {
  return question.type === "choice" ? Boolean(item.selected) : item.inputs.some((value) => value.trim());
}

export function outcomeOf(question: Question, item: ItemState): "correct" | "wrong" | "skipped" | "pending" | "unanswered" {
  if (item.skipped) return "skipped";
  if (!item.revealed || !hasAnswer(question, item)) return "unanswered";
  if (question.type === "choice") return item.selected === question.answer ? "correct" : "wrong";
  if (item.auto) return "correct";
  return item.selfGrade ?? "pending";
}

export function SessionView({
  bank,
  explanations,
  store,
  spec,
  onRecord,
  onRegrade,
  onIndex,
  onExit,
}: {
  bank: QuestionBank;
  explanations: ExplanationMap;
  store: ProgressStore;
  spec: SessionSpec;
  onRecord: (clusterId: string, attempt: Attempt) => void;
  onRegrade: (clusterId: string, outcome: "correct" | "wrong") => void;
  onIndex: (index: number) => void;
  onExit: () => void;
}) {
  const questions = useMemo(
    () => spec.ids.map((id) => bank.questions.find((question) => question.id === id)).filter((q): q is Question => Boolean(q)),
    [bank.questions, spec.ids],
  );
  const [index, setIndex] = useState(Math.min(spec.startIndex ?? 0, Math.max(questions.length - 1, 0)));
  const [items, setItems] = useState<Record<string, ItemState>>({});
  const [finished, setFinished] = useState(false);
  const materialRef = useRef<HTMLElement>(null);

  const question = questions[index];
  const item = (question && items[question.id]) || blank();

  function patch(id: string, update: Partial<ItemState>) {
    setItems((current) => ({ ...current, [id]: { ...(current[id] ?? blank()), ...update } }));
  }

  function go(next: number) {
    setIndex(next);
    onIndex(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /** Grade one question; records choice answers and automatically matched short answers. */
  function grade(target: Question, state: ItemState): ItemState {
    if (target.type === "choice") {
      const next = { ...state, revealed: true, recorded: true };
      onRecord(target.clusterId, { at: new Date().toISOString(), outcome: state.selected === target.answer ? "correct" : "wrong", answer: String(state.selected) });
      return next;
    }
    const expected = target.answerParts ?? [{ text: target.answerText ?? "" }];
    const result = gradeShort(state.inputs, expected);
    const next = { ...state, revealed: true, auto: result.auto, partResults: result.parts, recorded: result.auto };
    if (result.auto) onRecord(target.clusterId, { at: new Date().toISOString(), outcome: "correct", answer: state.inputs.join(" / ") });
    return next;
  }

  /** Records outside the state updater: React may run updaters twice. */
  function gradeCurrent() {
    const next = grade(question, item);
    setItems((current) => ({ ...current, [question.id]: next }));
  }

  function selfGrade(target: Question, state: ItemState, value: "correct" | "wrong") {
    if (!state.recorded) {
      onRecord(target.clusterId, { at: new Date().toISOString(), outcome: value, selfGraded: true, answer: state.inputs.join(" / ") });
    } else if (state.selfGrade && state.selfGrade !== value) {
      onRegrade(target.clusterId, value);
    }
    patch(target.id, { selfGrade: value, recorded: true });
  }

  function skip(target: Question) {
    onRecord(target.clusterId, { at: new Date().toISOString(), outcome: "skipped" });
    patch(target.id, { skipped: true, revealed: true, recorded: true });
  }

  function submitExam() {
    const next = { ...items };
    for (const target of questions) {
      const state = next[target.id] ?? blank();
      if (state.revealed || !hasAnswer(target, state)) continue;
      next[target.id] = grade(target, state);
    }
    setItems(next);
    setFinished(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (!question) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <p className="font-bold">조건에 맞는 문제가 없습니다.</p>
        <Button className="mt-4 rounded-xl" onClick={onExit}>홈으로</Button>
      </div>
    );
  }

  if (finished) {
    return (
      <ResultView
        bank={bank}
        explanations={explanations}
        questions={questions}
        items={items}
        title={spec.title}
        onSelfGrade={(target, value) => selfGrade(target, items[target.id] ?? blank(), value)}
        onExit={onExit}
      />
    );
  }

  const record = store.questions[question.clusterId];
  // "모르겠어요" counts as a wrong answer
  const wrongCount = (record?.wrong ?? 0) + (record?.skipped ?? 0);
  const answeredCount = questions.filter((target) => {
    const state = items[target.id];
    return state && (state.revealed || hasAnswer(target, state));
  }).length;
  const isLast = index === questions.length - 1;
  const study = spec.mode === "study";

  const answerArea = (
    <>
    {question.type === "choice" ? (
      <ChoiceOptions
        question={question}
        selected={item.selected}
        revealed={study && item.revealed}
        onChoose={(value) => patch(question.id, { selected: value })}
      />
    ) : (
      <ShortAnswerInputs
        question={question}
        values={item.inputs}
        revealed={study && item.revealed}
        partResults={study && item.revealed ? item.partResults : undefined}
        onChange={(values) => patch(question.id, { inputs: values })}
        onSubmit={() => {
          if (study && !item.revealed && hasAnswer(question, item)) gradeCurrent();
        }}
      />
    )}

    <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
      <span className="text-xs text-muted-foreground">교재 {question.page}쪽 · {question.number}번</span>
      {study && !item.revealed ? (
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" size="lg" className="gap-2 rounded-xl px-5 font-extrabold" onClick={() => skip(question)}>
            <CircleHelp className="size-4" /> 모르겠어요
          </Button>
          <Button
            size="lg"
            disabled={!hasAnswer(question, item)}
            className="rounded-xl px-6 font-extrabold"
            onClick={gradeCurrent}
          >
            정답 확인
          </Button>
        </div>
      ) : (
        <Button
          size="lg"
          className="gap-2 rounded-xl px-6 font-extrabold"
          onClick={() => (isLast ? (study ? setFinished(true) : submitExam()) : go(index + 1))}
        >
          {isLast ? (study ? "결과 보기" : "제출하고 채점") : "다음 문제"} <ChevronRight className="size-4" />
        </Button>
      )}
    </div>
    <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-border pt-5">
      <Button variant="ghost" size="sm" disabled={index === 0} onClick={() => go(index - 1)}>
        <ChevronLeft className="size-4" /> 이전 문제
      </Button>
      {!study && !isLast && (
        <Button variant="ghost" size="sm" onClick={() => go(index + 1)}>
          다음 문제 <ChevronRight className="size-4" />
        </Button>
      )}
    </div>
    </>
  );
  const explanationArea = (
    <>
    {study && item.revealed ? (
      <ExplanationPanel
        question={question}
        entry={explanations[question.clusterId]}
        result={toPanel(question, item)}
        onSelfGrade={(value) => selfGrade(question, item, value)}
      />
    ) : (
      <div className="flex min-h-[320px] flex-col items-center justify-center px-5 text-center xl:min-h-[420px]">
        <span className="mb-5 grid size-16 place-items-center rounded-2xl bg-background shadow-sm">
          <BookOpenCheck className="size-7 text-primary" />
        </span>
        <h3 className="text-lg font-extrabold">{study ? "답을 고르거나 쓴 뒤 해설을 확인하세요" : "모든 문제를 푼 뒤 한 번에 채점합니다"}</h3>
        <p className="mt-2 max-w-xs text-sm leading-6 text-muted-foreground">
          {question.type === "choice"
            ? "정답의 근거, 네 선택지의 차이, 교재 해설이 여기에 표시됩니다."
            : "주관식은 표기가 정답과 같으면 자동으로 채점하고, 다르면 정답을 보여 드린 뒤 직접 채점합니다."}
        </p>
      </div>
    )}
    </>
  );
  const split = hasReference(question, bank);
  const asideClass = `relative min-w-0 p-5 transition-colors sm:p-8 ${study && item.revealed ? "bg-[#eff6ff] dark:bg-[#102a46]" : "bg-secondary/35"}`;

  return (
    <div className="mx-auto max-w-[1480px] px-4 py-5 sm:px-7 sm:py-7">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold text-primary">{study ? "학습 모드 · 한 문제씩 채점" : "시험 모드 · 다 풀고 한 번에 채점"}</p>
          <h1 className="truncate text-xl font-black tracking-[-0.03em] sm:text-2xl">{spec.title}</h1>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" className="rounded-xl" onClick={onExit}>
            <Home className="size-4" /> 홈
          </Button>
          {!study && (
            <Button className="rounded-xl font-extrabold" onClick={submitExam}>
              <ClipboardCheck className="size-4" /> 제출하고 채점
            </Button>
          )}
        </div>
      </div>
      <div className="mb-5">
        <div className="mb-1.5 flex justify-between text-xs font-semibold text-muted-foreground">
          <span>{index + 1} / {questions.length}</span>
          <span>{study ? `확인 ${answeredCount}문제` : `답한 문제 ${answeredCount}`}</span>
        </div>
        <Progress value={((index + 1) / questions.length) * 100} className="h-2 bg-primary/15" />
      </div>

      {split ? (
        // Long body code or a previous question: on wide screens the question and its code stay
        // in view (sticky, scrolling on their own) while the answer and explanation scroll beside them.
        <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(380px,.95fr)] lg:items-start">
          <section
            ref={materialRef}
            className="min-w-0 rounded-[26px] border border-border bg-card p-5 shadow-[0_20px_60px_rgba(16,35,58,.08)] sm:p-8 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-10rem)] lg:overflow-y-auto lg:overscroll-contain xl:max-h-[calc(100dvh-6.5rem)]"
          >
            <QuestionHead question={question} bank={bank} wrongCount={wrongCount} referenceOpen />
          </section>
          <div className="min-w-0 overflow-hidden rounded-[26px] border border-border bg-card shadow-[0_20px_60px_rgba(16,35,58,.08)]">
            <section className="min-w-0 p-5 sm:p-8">{answerArea}</section>
            <aside className={`border-t border-border ${asideClass}`}>{explanationArea}</aside>
          </div>
          <ReferencePeek key={question.id} question={question} bank={bank} target={materialRef} />
        </div>
      ) : (
        <article className="grid min-w-0 overflow-hidden rounded-[26px] border border-border bg-card shadow-[0_20px_60px_rgba(16,35,58,.08)] xl:grid-cols-[minmax(0,1.08fr)_minmax(360px,.92fr)]">
          <section className="min-w-0 p-5 sm:p-8 xl:border-r xl:border-border">
            <QuestionHead question={question} bank={bank} wrongCount={wrongCount} />
          {answerArea}
          </section>

          <aside className={asideClass}>{explanationArea}</aside>
        </article>
      )}

      <Navigator
        questions={questions}
        items={items}
        index={index}
        study={study}
        onJump={go}
      />
    </div>
  );
}

function Navigator({
  questions,
  items,
  index,
  study,
  onJump,
}: {
  questions: Question[];
  items: Record<string, ItemState>;
  index: number;
  study: boolean;
  onJump: (index: number) => void;
}) {
  return (
    <nav aria-label="문제 이동" className="mt-6 rounded-[22px] border border-border bg-card p-4">
      <p className="mb-3 flex items-center gap-2 text-sm font-extrabold">
        <ListChecks className="size-4" /> 문제 이동
      </p>
      <div className="flex flex-wrap gap-1.5">
        {questions.map((target, position) => {
          const state = items[target.id];
          const outcome = state ? outcomeOf(target, state) : "unanswered";
          const answered = state && hasAnswer(target, state);
          const tone = !study
            ? answered
              ? "bg-primary/15 text-primary"
              : "bg-muted text-muted-foreground"
            : outcome === "correct"
              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
              : outcome === "wrong"
                ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200"
                : outcome === "skipped"
                  ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200"
                  : outcome === "pending"
                  ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200"
                  : "bg-muted text-muted-foreground";
          return (
            <button
              key={target.id}
              type="button"
              aria-current={position === index ? "step" : undefined}
              onClick={() => onJump(position)}
              className={`h-9 min-w-9 rounded-lg px-2 text-xs font-bold transition ${tone} ${position === index ? "ring-2 ring-primary" : ""}`}
            >
              {target.number}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

function ResultView({
  bank,
  explanations,
  questions,
  items,
  title,
  onSelfGrade,
  onExit,
}: {
  bank: QuestionBank;
  explanations: ExplanationMap;
  questions: Question[];
  items: Record<string, ItemState>;
  title: string;
  onSelfGrade: (question: Question, value: "correct" | "wrong") => void;
  onExit: () => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const outcomes = questions.map((question) => outcomeOf(question, items[question.id] ?? blank()));
  const count = (kind: string) => outcomes.filter((value) => value === kind).length;
  const graded = count("correct") + count("wrong") + count("skipped");
  const metrics = [
    { label: "정답", value: count("correct"), tone: "text-emerald-700 dark:text-emerald-300" },
    { label: "오답", value: count("wrong"), tone: "text-rose-700 dark:text-rose-300" },
    { label: "직접 채점 대기", value: count("pending"), tone: "text-amber-700 dark:text-amber-300" },
    { label: "모르겠어요 (오답)", value: count("skipped"), tone: "text-rose-700 dark:text-rose-300" },
    { label: "답하지 않음", value: count("unanswered"), tone: "text-muted-foreground" },
  ];
  const label = { correct: "정답", wrong: "오답", pending: "직접 채점", skipped: "모르겠어요", unanswered: "답하지 않음" } as const;
  return (
    <div className="mx-auto max-w-[1100px] px-4 py-6 sm:px-7 sm:py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-primary">채점 결과</p>
          <h1 className="text-2xl font-black tracking-[-0.03em] sm:text-3xl">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {graded ? `채점한 ${graded}문제(모르겠어요 포함) 중 ${count("correct")}문제 정답 (${Math.round((count("correct") / graded) * 100)}%)` : "아직 채점한 문제가 없습니다"} · 답하지 않은 문제는 기록하지 않습니다.
          </p>
        </div>
        <Button className="rounded-xl" onClick={onExit}>
          <Home className="size-4" /> 홈으로
        </Button>
      </div>
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {metrics.map((metric) => (
          <div key={metric.label} className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs font-bold text-muted-foreground">{metric.label}</p>
            <p className={`mt-1 text-2xl font-black ${metric.tone}`}>{metric.value}</p>
          </div>
        ))}
      </div>
      <ol className="space-y-3">
        {questions.map((question, position) => {
          const outcome = outcomes[position];
          const item = items[question.id] ?? blank();
          const expanded = open === question.id || outcome === "pending";
          return (
            <li key={question.id} className="overflow-hidden rounded-2xl border border-border bg-card">
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => setOpen(expanded && outcome !== "pending" ? null : question.id)}
                className="flex w-full items-start gap-3 p-4 text-left"
              >
                <span
                  className={`mt-0.5 shrink-0 rounded-lg px-2 py-0.5 text-xs font-bold ${
                    outcome === "correct"
                      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                      : outcome === "wrong" || outcome === "skipped"
                        ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200"
                        : outcome === "unanswered"
                          ? "bg-muted text-muted-foreground"
                          : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200"
                  }`}
                >
                  {label[outcome]}
                </span>
                <span className="min-w-0 flex-1 text-sm leading-6">
                  <strong className="text-primary">Q{question.number}.</strong> <StemText stem={question.stem} />
                </span>
              </button>
              {expanded && (
                <div className="border-t border-border bg-[#eff6ff] p-4 sm:p-6 dark:bg-[#102a46]">
                  {outcome === "unanswered" ? (
                    <QuestionHead question={question} bank={bank} wrongCount={0} />
                  ) : null}
                  <ExplanationPanel
                    question={question}
                    entry={explanations[question.clusterId]}
                    result={{ ...toPanel(question, { ...item, revealed: true }), unanswered: outcome === "unanswered" }}
                    onSelfGrade={(value) => onSelfGrade(question, value)}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
