"use client";

import { useCallback, useEffect, useState } from "react";
import { BarChart3, Grid3x3, Home, Moon, RotateCcw, Sun, Type } from "lucide-react";

import { Button } from "@/components/ui/button";
import { HomeView } from "@/components/home-view";
import { ProfileView, WrongNotesView } from "@/components/records-views";
import { SessionView, type SessionSpec } from "@/components/session-view";
import { loadData } from "@/lib/data";
import {
  emptyStore,
  isInWrongNote,
  loadStore,
  recordAttempt,
  regradeLatest,
  saveStore,
  type Attempt,
  type Preferences,
  type ProgressStore,
} from "@/lib/progress";
import type { ExplanationMap, QuestionBank } from "@/lib/types";
import { StudyAppSwitcher } from "@/components/study-app-switcher";

type View = "home" | "session" | "wrong-notes" | "profile";

const FONT_NEXT: Record<Preferences["fontScale"], Preferences["fontScale"]> = { normal: "large", large: "xlarge", xlarge: "normal" };

export function StudyApp() {
  const [bank, setBank] = useState<QuestionBank | null>(null);
  const [explanations, setExplanations] = useState<ExplanationMap>({});
  const [error, setError] = useState("");
  const [store, setStore] = useState<ProgressStore>(emptyStore);
  const [view, setView] = useState<View>("home");
  const [session, setSession] = useState<SessionSpec | null>(null);
  const [sessionKey, setSessionKey] = useState(0);

  useEffect(() => {
    // Hydrate from localStorage after mount (static export has no server state).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStore(loadStore());
    loadData()
      .then((data) => {
        setBank(data.bank);
        setExplanations(data.explanations);
      })
      .catch((reason: unknown) => setError(String(reason)));
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", store.preferences.dark);
    document.documentElement.dataset.fontScale = store.preferences.fontScale;
  }, [store.preferences]);

  const update = useCallback((change: (current: ProgressStore) => ProgressStore) => {
    setStore((current) => {
      const next = change(current);
      saveStore(next);
      return next;
    });
  }, []);

  function startSession(spec: SessionSpec) {
    setSession(spec);
    setSessionKey((key) => key + 1);
    setView("session");
    update((current) => ({ ...current, session: { ids: spec.ids, index: spec.startIndex ?? 0, mode: spec.mode, title: spec.title, savedAt: new Date().toISOString() } }));
    window.scrollTo({ top: 0 });
  }

  function continueSession() {
    const saved = store.session;
    if (!saved) return;
    startSession({ ids: saved.ids, mode: saved.mode, title: saved.title, startIndex: saved.index });
  }

  function leaveSession() {
    setView("home");
    setSession(null);
  }

  if (error) {
    return (
      <main className="mx-auto max-w-xl px-4 py-20 text-center">
        <p className="font-bold">문제 데이터를 불러오지 못했습니다.</p>
        <p className="mt-2 text-sm text-muted-foreground">{error}</p>
      </main>
    );
  }

  const wrongCount = bank ? bank.questions.filter((question) => isInWrongNote(store.questions[question.clusterId])).length : 0;
  const nav: { id: View; label: string; icon: typeof Home; badge?: number }[] = [
    { id: "home", label: "문제 풀이", icon: Home },
    { id: "wrong-notes", label: "오답 노트", icon: RotateCcw, badge: wrongCount },
    { id: "profile", label: "나의 학습", icon: BarChart3 },
  ];

  return (
    <div className="min-h-dvh pb-20 xl:pb-0">
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/92 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1480px] items-center gap-2 px-3 sm:gap-3 sm:px-7">
          <button
            type="button"
            aria-label="홈으로 이동"
            onClick={() => {
              leaveSession();
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="group flex min-w-0 items-center gap-3 rounded-2xl px-1.5 py-1 transition-all hover:bg-accent active:scale-[0.96]"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-[14px] bg-primary text-primary-foreground shadow-sm">
              <Grid3x3 className="size-5" strokeWidth={2.2} />
            </span>
            <span className="min-w-0 text-left">
              <span className="block truncate text-[0.9375rem] font-extrabold tracking-[-0.02em]">PyTorch·CNN</span>
              <span className="hidden text-xs font-semibold text-muted-foreground sm:block">문제은행</span>
            </span>
          </button>
          <nav className="ml-3 hidden items-center gap-1 xl:flex" aria-label="주요 메뉴">
            {nav.map((item) => {
              const Icon = item.icon;
              const active = view === item.id || (item.id === "home" && view === "session");
              return (
                <Button key={item.id} variant={active ? "secondary" : "ghost"} className="gap-2 rounded-xl" onClick={() => (item.id === "home" ? leaveSession() : setView(item.id))}>
                  <Icon className="size-4" /> {item.label}
                  {item.badge ? <span className="rounded-full bg-rose-500 px-1.5 text-[0.6875rem] font-bold text-white">{item.badge}</span> : null}
                </Button>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <StudyAppSwitcher />
            <Button
              variant="ghost"
              size="icon"
              aria-label={`글자 크기 바꾸기 (지금: ${{ normal: "보통", large: "크게", xlarge: "더 크게" }[store.preferences.fontScale]})`}
              className="rounded-xl"
              onClick={() => update((current) => ({ ...current, preferences: { ...current.preferences, fontScale: FONT_NEXT[current.preferences.fontScale] } }))}
            >
              <Type className="size-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={store.preferences.dark ? "밝은 화면으로" : "어두운 화면으로"}
              className="rounded-xl"
              onClick={() => update((current) => ({ ...current, preferences: { ...current.preferences, dark: !current.preferences.dark } }))}
            >
              {store.preferences.dark ? <Sun className="size-5" /> : <Moon className="size-5" />}
            </Button>
          </div>
        </div>
      </header>

      <main>
        {!bank ? (
          <p className="px-4 py-20 text-center text-sm text-muted-foreground">문제를 불러오는 중입니다…</p>
        ) : view === "session" && session ? (
          <SessionView
            key={sessionKey}
            bank={bank}
            explanations={explanations}
            store={store}
            spec={session}
            onRecord={(clusterId: string, attempt: Attempt) => update((current) => recordAttempt(current, clusterId, attempt))}
            onRegrade={(clusterId, outcome) => update((current) => regradeLatest(current, clusterId, outcome))}
            onIndex={(index) => update((current) => (current.session ? { ...current, session: { ...current.session, index } } : current))}
            onExit={() => {
              update((current) => ({ ...current, session: undefined }));
              leaveSession();
            }}
          />
        ) : view === "wrong-notes" ? (
          <WrongNotesView bank={bank} store={store} onStart={startSession} />
        ) : view === "profile" ? (
          <ProfileView bank={bank} store={store} onReset={() => update((current) => ({ ...emptyStore(), preferences: current.preferences }))} />
        ) : (
          <HomeView bank={bank} store={store} onStart={startSession} onContinue={continueSession} />
        )}
      </main>

      <nav aria-label="주요 메뉴" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-border bg-background/95 backdrop-blur-xl xl:hidden">
        {nav.map((item) => {
          const Icon = item.icon;
          const active = view === item.id || (item.id === "home" && view === "session");
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => (item.id === "home" ? leaveSession() : setView(item.id))}
              className={`relative flex flex-col items-center gap-0.5 py-2.5 text-[0.6875rem] font-bold ${active ? "text-primary" : "text-muted-foreground"}`}
            >
              <Icon className="size-5" />
              {item.label}
              {item.badge ? <span className="absolute top-1.5 left-[calc(50%+6px)] rounded-full bg-rose-500 px-1.5 text-[0.625rem] text-white">{item.badge}</span> : null}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
