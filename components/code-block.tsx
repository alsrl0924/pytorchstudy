import { cn } from "@/lib/utils";

/** Textbook code or figure text: keeps line breaks, scrolls sideways on narrow screens. */
export function CodeBlock({ code, label, className }: { code: string; label?: string; className?: string }) {
  return (
    <figure className={cn("min-w-0", className)}>
      {label && <figcaption className="mb-1.5 text-xs font-bold text-muted-foreground">{label}</figcaption>}
      <pre
        tabIndex={0}
        className="source-code max-w-full touch-pan-x overflow-x-auto overscroll-x-contain rounded-xl bg-slate-950 px-4 py-3 font-mono text-[0.8125rem] leading-6 whitespace-pre text-slate-100 focus-visible:outline-2 focus-visible:outline-primary sm:text-sm"
      >
        <code>{code}</code>
      </pre>
    </figure>
  );
}
