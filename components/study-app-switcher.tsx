"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, LayoutGrid } from "lucide-react";

// Same menu as linuxstudy, netstudy and vibe (all on alsrl0924.github.io).
const apps = [
  { id: "netstudy", label: "네트워크관리사", href: "/netstudy/" },
  { id: "linuxstudy", label: "리눅스마스터", href: "/linuxstudy/" },
  { id: "ieipstudy", label: "정보처리산업기사", href: "/ieipstudy/" },
  { id: "vibe", label: "생성형 AI 용어집", href: "/vibe/" },
];

// 사이트 주인 계정(Supabase 사용자 ID)으로 로그인했을 때만 메뉴에 더 보이는 바로가기.
// 메뉴에서만 숨길 뿐 링크한 사이트 자체는 공개되어 있다(접근 제한이 아님).
// 이 앱은 로그인이 없어서, 같은 주소(alsrl0924.github.io)의 다른 앱이 저장한 공용 로그인을 읽기만 한다.
const OWNER_ID = "85b50db0-daec-4d3e-ad3b-44ba1cf12b4d";
const SHARED_AUTH_KEY = "sb-lkokgqqhsppezflqkbgx-auth-token";
const ownerApps = [
  { id: "pytorchstudy", label: "PyTorch·CNN", href: "/pytorchstudy/" },
  { id: "algorithm-practice", label: "알고리즘 연습실", href: "/algorithm-practice/" },
];

function storedOwner(): string | null {
  try {
    const id = JSON.parse(window.localStorage.getItem(SHARED_AUTH_KEY) ?? "null")?.user?.id;
    return typeof id === "string" ? id : null;
  } catch {
    return null;
  }
}

const itemClass =
  "flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm font-semibold hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring aria-[current=page]:bg-secondary";

export function StudyAppSwitcher() {
  const ref = useRef<HTMLDetailsElement>(null);
  const [isOwner, setIsOwner] = useState(false);

  useEffect(() => {
    const close = (event: Event) => {
      const menu = ref.current;
      if (!menu?.open) return;
      if (event instanceof KeyboardEvent) {
        if (event.key !== "Escape") return;
        menu.open = false;
        menu.querySelector("summary")?.focus();
      } else if (!menu.contains(event.target as Node)) {
        menu.open = false;
      }
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", close);
    };
  }, []);

  const visible = isOwner ? [...apps, ...ownerApps] : apps;
  return (
    <details
      ref={ref}
      className="relative shrink-0"
      // 메뉴를 열 때마다 저장된 로그인을 다시 읽어, 다른 앱에서 로그인·로그아웃한 뒤에도 맞게 보인다.
      onToggle={(event) => {
        if (event.currentTarget.open) setIsOwner(storedOwner() === OWNER_ID);
      }}
    >
      <summary
        aria-label="다른 학습앱"
        className="flex h-10 cursor-pointer list-none items-center gap-1.5 rounded-xl border border-border px-2.5 hover:bg-accent [&::-webkit-details-marker]:hidden"
      >
        <LayoutGrid className="size-4" />
        <span className="hidden text-xs font-bold xl:inline">다른 학습앱</span>
        <ChevronDown className="hidden size-3.5 sm:block" />
      </summary>
      <nav
        aria-label="학습앱 이동"
        className="absolute right-0 z-50 mt-2 w-60 max-w-[calc(100vw-24px)] rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-lg"
      >
        {visible.map((app) => (
          <a key={app.id} href={app.href} aria-current={app.id === "pytorchstudy" ? "page" : undefined} className={itemClass}>
            {app.label}
            {app.id === "pytorchstudy" && <Check className="size-4" aria-hidden="true" />}
          </a>
        ))}
      </nav>
    </details>
  );
}
