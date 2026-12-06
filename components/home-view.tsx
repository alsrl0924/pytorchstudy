"use client";

import { useMemo, useState } from "react";
import { BookOpenCheck, Calculator, ClipboardList, Code2, Layers3, ListOrdered, Shuffle, Target } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { buildSessionIds, defaultPoolOptions, DIFFICULTY_LABEL, filterPool, type KindFilter, type KindId, type LevelFilter, type PoolOptions } from "@/lib/data";
import { accuracy, type ProgressStore } from "@/lib/progress";
import type { Difficulty, QuestionBank } from "@/lib/types";
import type { SessionSpec } from "@/components/session-view";

const PART_NAMES = ["Ⅰ", "Ⅱ", "Ⅲ"];

export function accuracyTone(value: number | null) {
  if (value === null) return "text-muted-foreground";
  if (value < 50) return "text-rose-600 dark:text-rose-300";
  if (value < 80) return "text-amber-600 dark:text-amber-300";
  return "text-blue-700 dark:text-blue-300";
}

export function HomeView({
  bank,
  store,
  onStart,
  onContinue,
}: {
  bank: QuestionBank;
  store: ProgressStore;
  onStart: (spec: SessionSpec) => void;
  onContinue: () => void;
}) {
  const [options, setOptions] = useState<PoolOptions>(defaultPoolOptions);
  const [mode, setMode] = useState<"study" | "exam">("study");
  const [message, setMessage] = useState("");
  const poolSize = useMemo(() => filterPool(bank, store, options).length, [bank, store, options]);

  const today = new Date().toISOString().slice(0, 10);
  const all = Object.values(store.questions);
  const todayCount = all.flatMap((item) => item.history).filter((item) => item.at.slice(0, 10) === today).length;
  const solved = bank.questions.filter((question) => (store.questions[question.clusterId]?.history.length ?? 0) > 0).length;

  function update<K extends keyof PoolOptions>(key: K, value: PoolOptions[K]) {
    setMessage("");
    setOptions((current) => ({ ...current, [key]: value }));
  }

  function scopeTitle(scope: PoolOptions["scope"]) {
    if (scope === "all") return "전체 문제";
    if (scope.startsWith("part:")) {
      const part = bank.parts.find((item) => item.id === Number(scope.slice(5)));
      return part?.title ?? "장";
    }
    const section = bank.sections.find((item) => item.id === scope.slice(8));
    return section ? `${PART_NAMES[section.part - 1]}-${section.title}` : "소단원";
  }

  function start(override?: Partial<PoolOptions>, overrideMode?: "study" | "exam") {
    const chosen = { ...options, ...override };
    const ids = buildSessionIds(bank, store, chosen);
    if (!ids.length) {
      setMessage("조건에 맞는 문제가 없습니다. 범위나 유형을 바꿔 보세요.");
      return;
    }
    const kindLabel = chosen.kind.length ? ` · ${chosen.kind.map((kind) => (kind === "choice" ? "선다형" : kind)).join("·")}` : "";
    const levelLabel = chosen.level.length ? ` · ${[...chosen.level].sort().map((level) => DIFFICULTY_LABEL[level]).join("·")}` : "";
    const extra = chosen.minWrong ? ` · ${chosen.minWrong}번 이상 틀린 문제` : chosen.everWrong ? " · 틀린 적 있는 문제" : chosen.onlyWrong ? " · 아직 못 맞힌 문제" : chosen.unsolvedOnly ? " · 안 푼 문제" : "";
    onStart({ ids, mode: overrideMode ?? mode, title: `${scopeTitle(chosen.scope)}${kindLabel}${levelLabel}${extra}` });
  }

  const kinds: { id: "all" | KindId; label: string; icon: typeof Code2 }[] = [
    { id: "all", label: "전체", icon: Layers3 },
    { id: "choice", label: "선다형", icon: ClipboardList },
    { id: "출력 예측", label: "출력 예측", icon: Code2 },
    { id: "계산", label: "계산", icon: Calculator },
  ];

  function toggleKind(kind: "all" | KindId) {
    if (kind === "all") return update("kind", []);
    const chosen: KindFilter = options.kind.includes(kind) ? options.kind.filter((item) => item !== kind) : [...options.kind, kind];
    update("kind", chosen.length === 3 ? [] : chosen);
  }

  const levels: ("all" | Difficulty)[] = ["all", 1, 2, 3, 4];
  const levelCount = (level: "all" | Difficulty) =>
    level === "all" ? bank.questions.length : bank.questions.filter((question) => question.difficulty === level).length;
  function toggleLevel(level: "all" | Difficulty) {
    if (level === "all") return update("level", []);
    const chosen: LevelFilter = options.level.includes(level)
      ? options.level.filter((item) => item !== level)
      : [...options.level, level];
    update("level", chosen.length === 4 ? [] : chosen);
  }

  return (
    <div className="mx-auto grid max-w-[1480px] gap-7 px-4 py-6 sm:px-7 lg:grid-cols-[300px_minmax(0,1fr)] lg:py-8">
      <aside className="space-y-5">
        <section className="overflow-hidden rounded-[24px] border border-[#cfe0f7] bg-[#e5f0ff] p-5 text-[#173a6a] shadow-[0_18px_45px_rgba(37,99,235,.11)] dark:border-[#294463] dark:bg-[#163b60] dark:text-[#edf6ff]">
          <div className="mb-8 flex items-start justify-between">
            <div>
              <p className="text-xs font-bold text-[#2563eb] dark:text-[#93c5fd]">오늘의 학습</p>
              <p className="mt-1 text-3xl font-black tracking-[-0.04em]">{todayCount}문제</p>
            </div>
            <Target className="size-7 text-[#2563eb] dark:text-[#60a5fa]" />
          </div>
          <div className="flex items-end justify-between text-xs">
            <span className="text-[#62738c] dark:text-[#b9cbe0]">한 번 이상 푼 문제</span>
            <strong>
              {solved} / {bank.questions.length}
            </strong>
          </div>
          <Progress
            value={(solved / bank.questions.length) * 100}
            className="mt-2 h-2 bg-[#2563eb]/15 [&>div]:bg-[#2563eb] dark:bg-white/15 dark:[&>div]:bg-[#60a5fa]"
          />
        </section>

        {store.session && (
          <section className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-blue-950 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-100">
            <p className="font-extrabold">진행 중인 학습이 있습니다</p>
            <p className="mt-0.5 truncate text-sm opacity-75">
              {store.session.title} · {store.session.index + 1}/{store.session.ids.length}번째
            </p>
            <Button variant="outline" className="mt-3 w-full rounded-xl border-blue-300 bg-white/70 dark:bg-black/20" onClick={onContinue}>
              이어 풀기
            </Button>
          </section>
        )}

        <nav aria-label="장별 바로 풀기" className="grid gap-2">
          {bank.parts.map((part) => {
            const questions = bank.questions.filter((question) => question.part === part.id);
            const progress = questions.map((question) => store.questions[question.clusterId]).filter(Boolean);
            const value = accuracy(progress);
            return (
              <button
                key={part.id}
                type="button"
                onClick={() => start({ scope: `part:${part.id}`, kind: [], level: [], onlyWrong: false, everWrong: false, minWrong: 0, unsolvedOnly: false })}
                className="group flex items-center gap-3 rounded-2xl border border-transparent bg-card p-3.5 text-left transition-all hover:border-border hover:bg-accent"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-sm font-black text-primary">
                  {PART_NAMES[part.id - 1]}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold">{part.title.replace(/^[ⅠⅡⅢ]\.\s*/, "")}</span>
                  <span className="block text-xs text-muted-foreground">
                    {questions.length}문제 · 정답률 <span className={accuracyTone(value)}>{value === null ? "기록 없음" : `${value}%`}</span>
                  </span>
                </span>
              </button>
            );
          })}
        </nav>
      </aside>

      <section className="min-w-0 space-y-6">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="rounded-lg">
              인공지능애플리케이션
            </Badge>
            <span className="text-xs font-semibold text-muted-foreground">
              총 {bank.meta.questions}문항 · 선다형 {bank.meta.choice} · 주관식 {bank.meta.short}
            </span>
          </div>
          <h1 className="text-[clamp(1.75rem,4vw,2.65rem)] font-black tracking-[-0.045em]">PyTorch와 CNN 확인 문제</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            교재 「PyTorch와 CNN 핵심 정리와 확인 문제」의 문제와 정답을 그대로 사용합니다. 주관식은 답을 써서 확인하고, 교재 해설과 상세 해설을 함께 봅니다.
          </p>
        </div>

        <section className="rounded-[26px] border border-border bg-card p-5 shadow-[0_20px_60px_rgba(16,35,58,.06)] sm:p-7">
          <div className="grid gap-6">
            <fieldset>
              <legend className="mb-3 text-sm font-extrabold">풀이 방식</legend>
              <Tabs value={mode} onValueChange={(value) => setMode(value as "study" | "exam")}>
                <TabsList className="grid h-auto w-full grid-cols-2 rounded-xl p-1">
                  <TabsTrigger value="study" className="rounded-lg py-2 font-bold">
                    학습 모드
                  </TabsTrigger>
                  <TabsTrigger value="exam" className="rounded-lg py-2 font-bold">
                    시험 모드
                  </TabsTrigger>
                </TabsList>
              </Tabs>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                {mode === "study" ? "한 문제씩 채점하고 바로 해설을 봅니다." : "모든 문제를 푼 뒤 한 번에 채점하고 결과에서 해설을 봅니다."}
              </p>
            </fieldset>

            <fieldset>
              <legend className="mb-3 text-sm font-extrabold">범위</legend>
              <select
                value={options.scope}
                onChange={(event) => update("scope", event.target.value as PoolOptions["scope"])}
                className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-semibold"
              >
                <option value="all">전체 ({bank.questions.length}문제)</option>
                {bank.parts.map((part) => (
                  <optgroup key={part.id} label={part.title}>
                    <option value={`part:${part.id}`}>{part.title} 전체</option>
                    {bank.sections
                      .filter((section) => section.part === part.id)
                      .map((section) => (
                        <option key={section.id} value={`section:${section.id}`}>
                          {PART_NAMES[part.id - 1]}-{section.title} ({bank.questions.filter((q) => q.section === section.id).length})
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            </fieldset>

            <fieldset>
              <legend className="mb-3 text-sm font-extrabold">문제 유형</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {kinds.map((kind) => {
                  const Icon = kind.icon;
                  const active = kind.id === "all" ? options.kind.length === 0 : options.kind.includes(kind.id);
                  return (
                    <button
                      key={kind.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleKind(kind.id)}
                      className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-bold transition ${
                        active ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-accent"
                      }`}
                    >
                      <Icon className="size-4" /> {kind.label}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">여러 개를 함께 고를 수 있습니다. 예: 출력 예측 + 계산 = 주관식만</p>
            </fieldset>

            <fieldset>
              <legend className="mb-3 text-sm font-extrabold">난이도</legend>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {levels.map((level) => {
                  const active = level === "all" ? options.level.length === 0 : options.level.includes(level);
                  return (
                    <button
                      key={level}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleLevel(level)}
                      className={`flex flex-col items-center justify-center rounded-xl border px-2 py-2 text-sm font-bold transition ${
                        active ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-accent"
                      }`}
                    >
                      <span className="whitespace-nowrap">{level === "all" ? "전체" : DIFFICULTY_LABEL[level]}</span>
                      <span className={`whitespace-nowrap text-xs font-semibold ${active ? "opacity-80" : "text-muted-foreground"}`}>
                        {level !== "all" && <span aria-hidden className={active ? "" : "text-amber-500"}>{"★".repeat(level)} </span>}
                        {levelCount(level)}문제
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">여러 개를 함께 고를 수 있습니다. 난이도는 문제 내용을 보고 AI가 매긴 참고용 등급입니다.</p>
            </fieldset>

            <div className="grid gap-6 sm:grid-cols-2">
              <fieldset>
                <legend className="mb-3 text-sm font-extrabold">순서</legend>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ["number", "번호순", ListOrdered],
                      ["random", "랜덤", Shuffle],
                    ] as const
                  ).map(([id, label, Icon]) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={options.order === id}
                      onClick={() => update("order", id)}
                      className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-bold transition ${
                        options.order === id ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-accent"
                      }`}
                    >
                      <Icon className="size-4" /> {label}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend className="mb-3 text-sm font-extrabold">문제 수</legend>
                <div className="grid grid-cols-4 gap-2">
                  {([10, 20, 30, "all"] as const).map((count) => (
                    <button
                      key={count}
                      type="button"
                      aria-pressed={options.count === count}
                      onClick={() => update("count", count)}
                      className={`rounded-xl border px-2 py-2.5 text-sm font-bold transition ${
                        options.count === count ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-accent"
                      }`}
                    >
                      {count === "all" ? "전부" : count}
                    </button>
                  ))}
                </div>
              </fieldset>
            </div>

            <fieldset className="flex flex-wrap gap-x-6 gap-y-3">
              <legend className="mb-3 text-sm font-extrabold">추가 조건</legend>
              {/* The record filters exclude each other. */}
              {([
                ["everWrong", "틀린 적 있는 문제만"],
                ["onlyWrong", "아직 못 맞힌 문제만"],
                ["unsolvedOnly", "아직 안 푼 문제만"],
              ] as const).map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 text-sm font-semibold">
                  <input
                    type="checkbox"
                    className="size-4 accent-[var(--primary)]"
                    checked={options[key]}
                    onChange={(event) =>
                      setOptions((c) => ({ ...c, everWrong: false, onlyWrong: false, unsolvedOnly: false, minWrong: 0, [key]: event.target.checked }))
                    }
                  />
                  {label}
                </label>
              ))}
              <span className="flex items-center gap-2 text-sm font-semibold">
                <input
                  id="min-wrong"
                  type="checkbox"
                  className="size-4 accent-[var(--primary)]"
                  checked={options.minWrong > 0}
                  onChange={(event) =>
                    setOptions((c) => ({ ...c, everWrong: false, onlyWrong: false, unsolvedOnly: false, minWrong: event.target.checked ? 2 : 0 }))
                  }
                />
                <select
                  aria-label="틀린 횟수"
                  value={options.minWrong || 2}
                  onChange={(event) =>
                    setOptions((c) => ({ ...c, everWrong: false, onlyWrong: false, unsolvedOnly: false, minWrong: Number(event.target.value) }))
                  }
                  className="h-8 rounded-lg border border-border bg-background px-1.5 text-sm font-semibold"
                >
                  {[2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n}번
                    </option>
                  ))}
                </select>
                <label htmlFor="min-wrong">이상 틀린 문제만</label>
              </span>
            </fieldset>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
              <p className="text-sm font-semibold text-muted-foreground">
                조건에 맞는 문제 <strong className="text-foreground">{poolSize}</strong>개
                {options.count !== "all" && poolSize > options.count ? ` 중 ${options.count}개` : ""}
              </p>
              <Button size="lg" className="rounded-xl px-7 font-extrabold" onClick={() => start()}>
                <BookOpenCheck className="size-4" /> 풀기 시작
              </Button>
            </div>
            {message && <p className="text-sm font-semibold text-rose-600 dark:text-rose-300">{message}</p>}
          </div>
        </section>

        <section>
          <h2 className="mb-3 text-lg font-black tracking-[-0.03em]">소단원별 바로 풀기</h2>
          <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
            {bank.sections.map((section) => {
              const questions = bank.questions.filter((question) => question.section === section.id);
              const records = questions.map((question) => store.questions[question.clusterId]);
              const done = records.filter((item) => (item?.history.length ?? 0) > 0).length;
              const value = accuracy(records.filter((item): item is NonNullable<typeof item> => Boolean(item)));
              return (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => start({ scope: `section:${section.id}`, kind: [], level: [], onlyWrong: false, everWrong: false, minWrong: 0, unsolvedOnly: false, order: "number", count: "all" })}
                  className="rounded-2xl border border-border bg-card p-4 text-left transition hover:border-primary/40 hover:bg-accent/50"
                >
                  <p className="text-xs font-bold text-primary">{PART_NAMES[section.part - 1]}장</p>
                  <p className="mt-0.5 truncate font-bold">{section.title}</p>
                  <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                    <span>
                      {done}/{questions.length} 풀이
                    </span>
                    <span className={`font-bold ${accuracyTone(value)}`}>{value === null ? "기록 없음" : `정답률 ${value}%`}</span>
                  </div>
                  <Progress value={(done / questions.length) * 100} className="mt-1.5 h-1.5 bg-primary/10" />
                </button>
              );
            })}
          </div>
        </section>
      </section>
    </div>
  );
}
