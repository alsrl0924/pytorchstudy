"use client";

import { useState } from "react";
import { BarChart3, ChevronDown, RotateCcw, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { SourceExplanation } from "@/components/explanation-panel";
import { CodeBlock } from "@/components/code-block";
import { accuracyTone } from "@/components/home-view";
import { kindBadgeClass } from "@/components/question-view";
import { accuracy, everWrong, isInWrongNote, type ProgressStore } from "@/lib/progress";
import type { QuestionBank } from "@/lib/types";
import type { SessionSpec } from "@/components/session-view";
import { StemText } from "@/components/stem-text";

const PART_NAMES = ["Ⅰ", "Ⅱ", "Ⅲ"];

export function WrongNotesView({
  bank,
  store,
  onStart,
}: {
  bank: QuestionBank;
  store: ProgressStore;
  onStart: (spec: SessionSpec) => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const [scope, setScope] = useState<"ever" | "now">("ever");
  const ever = bank.questions.filter((question) => everWrong(store.questions[question.clusterId]));
  const now = bank.questions.filter((question) => isInWrongNote(store.questions[question.clusterId]));
  const wrong = scope === "ever" ? ever : now;
  return (
    <div className="mx-auto max-w-[1100px] px-4 py-6 sm:px-7 sm:py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-primary">오답 노트</p>
          <h1 className="text-2xl font-black tracking-[-0.03em] sm:text-3xl">다시 풀어 볼 문제 {wrong.length}개</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {scope === "ever"
              ? "한 번이라도 틀리거나 ‘모르겠어요’를 누른 문제입니다. 다시 맞혀도 목록에 남습니다."
              : "마지막 풀이가 오답이거나 ‘모르겠어요’였던 문제입니다. 다시 맞히면 목록에서 빠집니다."}
          </p>
          <div role="tablist" aria-label="오답 노트 범위" className="mt-3 inline-grid grid-cols-2 gap-1 rounded-xl bg-secondary p-1 text-sm font-bold">
            {([
              ["ever", `틀린 적 있는 문제 ${ever.length}`],
              ["now", `아직 못 맞힌 문제 ${now.length}`],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={scope === value}
                onClick={() => setScope(value)}
                className={`rounded-lg px-3 py-1.5 ${scope === value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <Button
          disabled={!wrong.length}
          className="rounded-xl font-extrabold"
          onClick={() => onStart({ ids: wrong.map((question) => question.id), mode: "study", title: scope === "ever" ? "틀린 적 있는 문제 다시 풀기" : "오답 노트 다시 풀기" })}
        >
          <RotateCcw className="size-4" /> 이 {wrong.length}문제 다시 풀기
        </Button>
      </div>
      {!wrong.length ? (
        <p className="rounded-2xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
          아직 오답 노트에 들어간 문제가 없습니다.
        </p>
      ) : (
        <ol className="space-y-3">
          {wrong.map((question) => {
            const record = store.questions[question.clusterId];
            const expanded = open === question.id;
            return (
              <li key={question.id} className="overflow-hidden rounded-2xl border border-border bg-card">
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setOpen(expanded ? null : question.id)}
                  className="flex w-full items-start gap-3 p-4 text-left"
                >
                  <span className={`mt-0.5 shrink-0 rounded-lg px-2 py-0.5 text-xs font-bold ${kindBadgeClass(question.kind)}`}>{question.kind}</span>
                  <span className="min-w-0 flex-1 text-sm leading-6">
                    <strong className="text-primary">Q{question.number}.</strong> <StemText stem={question.stem} />
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {record?.last === "correct" ? <strong className="text-emerald-700 dark:text-emerald-300">마지막 풀이 정답</strong> : record?.last === "skipped" ? "모르겠어요" : "오답"} · 누적 오답 {(record?.wrong ?? 0) + (record?.skipped ?? 0)}회 (모르겠어요 {record?.skipped ?? 0}회 포함)
                    </span>
                  </span>
                  <ChevronDown className={`mt-1 size-4 shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`} />
                </button>
                {expanded && (
                  <div className="space-y-4 border-t border-border p-4 sm:p-5">
                    {question.code && <CodeBlock code={question.code} />}
                    <SourceExplanation question={question} />
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

export function ProfileView({ bank, store, onReset }: { bank: QuestionBank; store: ProgressStore; onReset: () => void }) {
  const records = Object.values(store.questions);
  const total = accuracy(records);
  const graded = records.reduce((sum, item) => sum + item.correct + item.wrong + item.skipped, 0);
  const selfGraded = records.flatMap((item) => item.history).filter((item) => item.selfGraded).length;
  const skipped = records.reduce((sum, item) => sum + item.skipped, 0);
  const kinds = ["선다형", "출력 예측", "계산"] as const;

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-6 sm:px-7 sm:py-8">
      <div className="mb-6">
        <p className="text-xs font-bold text-primary">나의 학습</p>
        <h1 className="flex items-center gap-2 text-2xl font-black tracking-[-0.03em] sm:text-3xl">
          <BarChart3 className="size-6" /> 학습 기록
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">기록은 이 브라우저에만 저장됩니다. 다른 기기와 공유되지 않습니다.</p>
      </div>
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "전체 정답률", value: total === null ? "–" : `${total}%`, tone: accuracyTone(total) },
          { label: "채점한 풀이", value: `${graded}회`, tone: "" },
          { label: "직접 채점한 주관식", value: `${selfGraded}회`, tone: "" },
          { label: "모르겠어요", value: `${skipped}회`, tone: "" },
        ].map((metric) => (
          <div key={metric.label} className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs font-bold text-muted-foreground">{metric.label}</p>
            <p className={`mt-1 text-2xl font-black ${metric.tone}`}>{metric.value}</p>
          </div>
        ))}
      </div>

      <section className="mb-6 rounded-[22px] border border-border bg-card p-5">
        <h2 className="mb-4 font-extrabold">유형별 정답률</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {kinds.map((kind) => {
            const list = bank.questions.filter((q) => q.kind === kind).map((q) => store.questions[q.clusterId]).filter((r): r is NonNullable<typeof r> => Boolean(r));
            const value = accuracy(list);
            return <AccuracyRow key={kind} label={kind} value={value} />;
          })}
        </div>
      </section>

      <section className="mb-6 rounded-[22px] border border-border bg-card p-5">
        <h2 className="mb-4 font-extrabold">소단원별 정답률</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {bank.sections.map((section) => {
            const list = bank.questions
              .filter((q) => q.section === section.id)
              .map((q) => store.questions[q.clusterId])
              .filter((r): r is NonNullable<typeof r> => Boolean(r));
            return <AccuracyRow key={section.id} label={`${PART_NAMES[section.part - 1]}-${section.title}`} value={accuracy(list)} />;
          })}
        </div>
      </section>

      <Button
        variant="outline"
        className="rounded-xl text-rose-700 dark:text-rose-300"
        onClick={() => {
          if (window.confirm("이 브라우저의 학습 기록을 모두 지웁니다. 되돌릴 수 없습니다. 계속할까요?")) onReset();
        }}
      >
        <Trash2 className="size-4" /> 학습 기록 초기화
      </Button>
    </div>
  );
}

function AccuracyRow({ label, value }: { label: string; value: number | null }) {
  const bar = value === null ? "" : value < 50 ? "[&>div]:bg-rose-500" : value < 80 ? "[&>div]:bg-amber-500" : "[&>div]:bg-blue-600";
  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
        <span className="truncate font-semibold">{label}</span>
        <span className={`shrink-0 font-bold ${accuracyTone(value)}`}>{value === null ? "기록 없음" : `${value}%`}</span>
      </div>
      <Progress value={value ?? 0} className={`h-2 bg-muted ${bar}`} />
    </div>
  );
}
