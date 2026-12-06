"use client";

import { BookOpenText, Check, CircleHelp, PenLine, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ExplanationMarkdownBlock, ExplanationMarkdownInline } from "@/components/explanation-markdown";
import { CIRCLED } from "@/lib/data";
import type { ExplanationEntry, Question, StructuredExplanation } from "@/lib/types";

export type PanelResult = (
  | { kind: "choice"; selected?: number; skipped: boolean }
  | {
      kind: "short";
      skipped: boolean;
      inputs: string[];
      auto: boolean;
      partResults: boolean[];
      /** Learner's own decision when there was no automatic match. */
      selfGrade?: "correct" | "wrong";
    }
) & { unanswered?: boolean };

function verdict(question: Question, result: PanelResult): "correct" | "wrong" | "skipped" | "pending" | "unanswered" {
  if (result.unanswered) return "unanswered";
  if (result.skipped) return "skipped";
  if (result.kind === "choice") return result.selected === question.answer ? "correct" : "wrong";
  if (result.auto) return "correct";
  return result.selfGrade ?? "pending";
}

export function ExplanationPanel({
  question,
  entry,
  result,
  onSelfGrade,
}: {
  question: Question;
  entry?: ExplanationEntry;
  result: PanelResult;
  onSelfGrade?: (value: "correct" | "wrong") => void;
}) {
  const state = verdict(question, result);
  return (
    <div className="animate-in fade-in slide-in-from-bottom-2 space-y-7 duration-300">
      <ResultHeader question={question} state={state} />
      {result.kind === "short" && !result.skipped && !result.unanswered && (
        <ShortComparison question={question} result={result} state={state} onSelfGrade={onSelfGrade} />
      )}
      {entry ? (
        <StructuredBody question={question} structured={entry.structured} selected={result.kind === "choice" ? result.selected : undefined} />
      ) : (
        <p className="rounded-2xl border border-slate-200 bg-white/70 p-4 text-sm leading-6 text-muted-foreground dark:border-slate-800 dark:bg-black/15">
          상세 해설은 준비 중입니다. 아래 교재 해설을 먼저 확인하세요.
        </p>
      )}
      <SourceExplanation question={question} />
    </div>
  );
}

function ResultHeader({ question, state }: { question: Question; state: ReturnType<typeof verdict> }) {
  const tone =
    state === "correct" ? "bg-emerald-600" : state === "wrong" ? "bg-rose-500" : state === "skipped" ? "bg-rose-500" : "bg-slate-500";
  const title =
    state === "correct"
      ? "정답입니다"
      : state === "wrong"
        ? "오답입니다"
        : state === "skipped"
          ? "모르겠어요 · 오답으로 기록했습니다"
          : state === "unanswered"
            ? "답하지 않은 문제입니다"
            : "내 답과 정답을 비교해 직접 채점하세요";
  return (
    <div className="flex items-center gap-3">
      <span className={`grid size-11 shrink-0 place-items-center rounded-full text-white ${tone}`}>
        {state === "correct" ? <Check className="size-5" /> : state === "wrong" ? <X className="size-5" /> : state === "skipped" ? <CircleHelp className="size-5" /> : <PenLine className="size-5" />}
      </span>
      <div className="min-w-0">
        <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
          {question.type === "choice" ? `정답 ${CIRCLED[(question.answer ?? 1) - 1]}` : "교재 정답"}
        </p>
        <h3 className="text-lg font-black">{title}</h3>
      </div>
    </div>
  );
}

function ShortComparison({
  question,
  result,
  state,
  onSelfGrade,
}: {
  question: Question;
  result: Extract<PanelResult, { kind: "short" }>;
  state: ReturnType<typeof verdict>;
  onSelfGrade?: (value: "correct" | "wrong") => void;
}) {
  const parts = question.answerParts ?? [{ label: null, text: question.answerText ?? "" }];
  return (
    <section className="rounded-2xl border border-border bg-white/80 p-4 dark:bg-black/20">
      <div className="grid gap-3 text-sm">
        {parts.map((part, index) => (
          <div key={index} className="grid gap-1 sm:grid-cols-[4.5rem_minmax(0,1fr)] sm:gap-3">
            <span className="text-xs font-bold text-muted-foreground sm:pt-1">
              {parts.length > 1 ? (part.label?.startsWith("(") ? part.label : `답 ${index + 1}`) : "비교"}
            </span>
            <div className="grid min-w-0 gap-1">
              <p className="font-mono [overflow-wrap:anywhere]">
                <span className="mr-2 font-sans text-xs font-bold text-muted-foreground">내 답</span>
                {result.inputs[index]?.trim() || <span className="text-muted-foreground">(비어 있음)</span>}
                {result.partResults[index] && <Check className="ml-1 inline size-4 text-emerald-600" aria-label="일치" />}
              </p>
              <p className="font-mono font-bold text-emerald-800 [overflow-wrap:anywhere] dark:text-emerald-200">
                <span className="mr-2 font-sans text-xs font-bold text-muted-foreground">정답</span>
                {part.text}
              </p>
            </div>
          </div>
        ))}
      </div>
      {result.auto ? (
        <p className="mt-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          띄어쓰기·표기 차이를 빼고 정답과 같아 자동으로 정답 처리했습니다.
        </p>
      ) : (
        <div className="mt-4 border-t border-border pt-4">
          <p className="mb-3 text-sm leading-6">
            표기가 정답과 달라 자동으로 판정하지 않았습니다. 뜻이 같으면 <strong>맞았어요</strong>, 다르면 <strong>틀렸어요</strong>를 누르세요.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant={state === "correct" ? "default" : "outline"}
              className={`rounded-xl font-extrabold ${state === "correct" ? "bg-emerald-600 hover:bg-emerald-600/90" : ""}`}
              onClick={() => onSelfGrade?.("correct")}
            >
              <Check className="size-4" /> 맞았어요
            </Button>
            <Button
              variant={state === "wrong" ? "destructive" : "outline"}
              className="rounded-xl font-extrabold"
              onClick={() => onSelfGrade?.("wrong")}
            >
              <X className="size-4" /> 틀렸어요
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

function SectionHeading({ step, title, aside }: { step: number; title: string; aside?: string }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h4 className="flex items-center gap-2 text-base font-extrabold">
        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-black text-primary-foreground">{step}</span>
        {title}
      </h4>
      {aside && <span className="text-xs font-semibold text-muted-foreground">{aside}</span>}
    </div>
  );
}

function StructuredBody({
  question,
  structured,
  selected,
}: {
  question: Question;
  structured: StructuredExplanation;
  selected?: number;
}) {
  const { core } = structured;
  let step = 0;
  return (
    <div className="space-y-8 break-keep text-[0.9375rem] leading-7">
      <section>
        <SectionHeading step={++step} title="전체 해설" />
        <div className="space-y-3">
          {structured.summary.map((text) => (
            <ExplanationMarkdownBlock key={text} text={text} />
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-emerald-200 bg-white/70 p-3 sm:p-4 dark:border-emerald-900 dark:bg-black/15">
        <SectionHeading step={++step} title={question.type === "choice" ? "핵심 개념 정리" : "풀이"} />
        <div className="space-y-3">
          {core.paragraphs.map((text) => (
            <ExplanationMarkdownBlock key={text} text={text} />
          ))}
        </div>
        {core.table && (
          <div className="mt-4 min-w-0">
            <p className="mb-1.5 text-sm font-bold">
              <ExplanationMarkdownInline text={core.table.caption} />
            </p>
            <div role="region" aria-label={core.table.caption} tabIndex={0} className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full min-w-max border-collapse text-left text-sm leading-6">
                <thead className="bg-slate-50 dark:bg-slate-900">
                  <tr>
                    {core.table.columns.map((column, index) => (
                      <th key={index} scope="col" className="border-b border-slate-200 px-3 py-2 font-bold dark:border-slate-800">
                        <ExplanationMarkdownInline text={column} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {core.table.rows.map((row, rowIndex) => (
                    <tr key={rowIndex} className="border-b border-slate-100 last:border-0 dark:border-slate-800/60">
                      {row.map((cell, cellIndex) =>
                        cellIndex === 0 ? (
                          <th key={cellIndex} scope="row" className="px-3 py-2 align-top font-bold whitespace-nowrap">
                            <ExplanationMarkdownInline text={cell} />
                          </th>
                        ) : (
                          <td key={cellIndex} className="px-3 py-2 align-top whitespace-pre-line">
                            <ExplanationMarkdownInline text={cell} />
                          </td>
                        ),
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        {core.figure && (
          // eslint-disable-next-line @next/next/no-img-element -- static export, SVG figure
          <img
            src={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${core.figure.src.replace(/^\./, "")}`}
            width={core.figure.width}
            height={core.figure.height}
            alt={core.figure.alt}
            className="mt-4 h-auto max-w-full rounded-xl border border-border bg-white"
          />
        )}
      </section>

      {question.type === "choice" && structured.options && (
        <section>
          <SectionHeading step={++step} title="선택지별 상세 해설" aside="O: 맞는 지문 · X: 틀린 지문" />
          <ol className="space-y-3">
            {(question.options ?? []).map((option, index) => {
              const isAnswer = question.answer === index + 1;
              const statementTrue = structured.options?.[index]?.verdict === "O";
              return (
                <li
                  key={index}
                  className={`rounded-xl border border-l-4 bg-white/80 p-3.5 dark:bg-black/20 ${
                    isAnswer ? "border-emerald-200 border-l-emerald-500 dark:border-emerald-900" : "border-slate-200 border-l-rose-400 dark:border-slate-800"
                  }`}
                >
                  <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <strong className={statementTrue ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}>
                      {CIRCLED[index]} {statementTrue ? "O" : "X"}
                    </strong>
                    <span className="font-bold [overflow-wrap:anywhere]">{option}</span>
                    {isAnswer && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">정답</span>
                    )}
                    {selected === index + 1 && !isAnswer && (
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-800 dark:bg-rose-950 dark:text-rose-200">내가 고른 답</span>
                    )}
                  </div>
                  <ExplanationMarkdownBlock text={structured.options?.[index]?.text ?? ""} className="text-slate-700 dark:text-slate-300" />
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {structured.prerequisites.length > 0 && (
        <section className="rounded-2xl border border-blue-200 bg-blue-50/70 p-3 sm:p-4 dark:border-blue-900 dark:bg-blue-950/30">
          <SectionHeading step={++step} title="용어 풀이" />
          <ul className="space-y-3">
            {structured.prerequisites.map((item, index) => (
              <li key={index} className="rounded-xl bg-white/80 p-3.5 dark:bg-black/20">
                <p className="mb-1 font-extrabold text-blue-900 dark:text-blue-200">
                  <ExplanationMarkdownInline text={item.term} />
                </p>
                <ExplanationMarkdownBlock text={item.description} />
                <p className="mt-2 border-t border-blue-100 pt-2 text-sm leading-6 text-slate-700 dark:border-blue-900/60 dark:text-slate-300">
                  <span className="font-bold text-blue-800 dark:text-blue-300">이 문제와의 관계 · </span>
                  <ExplanationMarkdownInline text={item.relation} />
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** 교재 부록의 정답과 해설을 그대로 보여 준다(원문 보존). */
export function SourceExplanation({ question }: { question: Question }) {
  return (
    <section className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-[0.9375rem] leading-7 dark:border-amber-900/70 dark:bg-amber-950/30">
      <h4 className="mb-2 flex items-center gap-2 font-extrabold text-amber-950 dark:text-amber-100">
        <BookOpenText className="size-4" /> 교재 해설
        <span className="text-xs font-semibold text-amber-800/80 dark:text-amber-200/80">원문 그대로 · 부록 2</span>
      </h4>
      <p className="mb-1 font-bold [overflow-wrap:anywhere]">
        정답: {question.type === "choice" ? `${CIRCLED[(question.answer ?? 1) - 1]} ${question.options?.[(question.answer ?? 1) - 1] ?? ""}` : question.answerText}
      </p>
      <p className="break-keep text-slate-800 [overflow-wrap:anywhere] dark:text-slate-200">{question.sourceExplanation}</p>
    </section>
  );
}
