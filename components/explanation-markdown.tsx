import type { ReactNode } from "react";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

// 해설 파일에 textFormat: "markdown"이 있을 때만 쓴다. 코드·목록·표·굵게를 표시하며,
// 해설 안의 HTML은 실행하지 않고(react-markdown 기본값) 그림은 대체 글자만 보여 준다.
// 해설은 "0~9", "0~255"처럼 ~를 범위 표시로 쓴다. GFM 기본값은 ~ 하나로도 취소선을 만들므로 끈다(~~ 두 개만 취소선).
const remarkPlugins: [[typeof remarkGfm, { singleTilde: boolean }]] = [[remarkGfm, { singleTilde: false }]];

const shared: Components = {
  strong: ({ children }) => <strong className="font-bold text-slate-950 dark:text-white">{children}</strong>,
  // 인라인 코드는 사이트 공통 code 스타일(app/globals.css)을 따른다. 그 규칙은 레이어 밖이라 클래스로 못 덮으므로,
  // 코드 블록(```)의 code는 인라인 스타일로 배경·여백을 없앤다. 블록 코드는 언어 표시가 없어도 끝에 줄바꿈이 있다.
  code: ({ children, className }) =>
    className || String(children).includes("\n") ? (
      <code className={className} style={{ background: "transparent", padding: 0, fontSize: "inherit", fontWeight: 400 }}>
        {children}
      </code>
    ) : (
      <code className="font-mono [overflow-wrap:anywhere]">{children}</code>
    ),
  pre: ({ children }) => (
    <pre
      tabIndex={0}
      className="max-w-full touch-pan-x overflow-x-auto overscroll-x-contain rounded-lg bg-slate-950 px-3 py-2.5 font-mono text-xs leading-6 whitespace-pre text-slate-100 focus-visible:outline-2 focus-visible:outline-primary sm:text-sm"
    >
      {children}
    </pre>
  ),
  ul: ({ children }) => <ul className="list-disc space-y-1 ps-5">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal space-y-1 ps-5">{children}</ol>,
  table: ({ children }) => (
    <div role="region" aria-label="해설 표" tabIndex={0} className="max-w-full overflow-x-auto rounded-lg border border-slate-200 focus-visible:outline-2 focus-visible:outline-primary dark:border-slate-800">
      <table className="w-full min-w-max border-collapse text-left text-sm leading-6 [&_td]:border-t [&_td]:border-slate-200 [&_td]:px-2.5 [&_td]:py-1 [&_th]:bg-slate-50 [&_th]:px-2.5 [&_th]:py-1 dark:[&_td]:border-slate-800 dark:[&_th]:bg-slate-900">
        {children}
      </table>
    </div>
  ),
  a: ({ children, href }) => (
    <a href={href} target="_blank" rel="noreferrer noopener" className="text-primary underline underline-offset-2">
      {children}
    </a>
  ),
  img: ({ alt }) => alt || null,
};

/** 문단 자리(전체 해설·선지 해설·핵심 문단·사전지식 설명)에 쓰는 블록 표시. */
export function ExplanationMarkdownBlock({ text, className }: { text: string; className?: string }) {
  return (
    <div className={`min-w-0 space-y-2 [overflow-wrap:break-word] ${className ?? ""}`}>
      <Markdown remarkPlugins={remarkPlugins} components={shared}>
        {text}
      </Markdown>
    </div>
  );
}

/** 표 칸·구별 포인트·관계 설명처럼 한 줄 안에 들어가는 자리에 쓴다. 문단 태그를 만들지 않는다. */
export function ExplanationMarkdownInline({ text }: { text: string }) {
  return (
    <Markdown remarkPlugins={remarkPlugins} components={{ ...shared, p: ({ children }: { children?: ReactNode }) => <>{children}</> }}>
      {text}
    </Markdown>
  );
}
