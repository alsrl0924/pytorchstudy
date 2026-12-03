// 공용 4영역 해설 형식의 검사 규칙. 파일 단위 검사(validate-structured-explanation.mjs)와
// 프로젝트의 전체 감사가 같은 규칙을 쓴다. 규칙의 근거는 docs/EXPLANATION_GUIDE.md를 따른다.
// netstudy(네트워크관리사) 검사기를 일반화한 것으로, 선지 개수는 문제마다 원문 선지 수를 쓰고
// 시험별 금지 표현은 exam.config.json의 extraBannedPatterns로 더한다.
import { readFile } from "node:fs/promises";
import path from "node:path";

// 모든 시험에서 쓰지 않는 표현. 내용 없는 자동 문구이거나 사용자가 넣지 말라고 한 항목이다.
const nullPlaceholderPattern = /\bnull\b/i;

export const commonBannedPatterns = [
  /문제에서 요구한 조건에 해당하지 않습니다/,
  /정답 선택지는 ‘/,
  /교사용 정답에 해당/,
  /출제 기준 정답은/,
  /출제 기준으로는 맞/,
  /새 문제 대비/,
  /실전 확인 문제/,
  /\bundefined\b/i,
  nullPlaceholderPattern,
];

export function normalize(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^0-9a-z가-힣]/g, "");
}

export function asksForIncorrect(stem) {
  return /(옳지않|바르지않|적절하지않|맞지않|잘못|틀린|아닌것|해당하지않|거리가먼|부적합|일치하지않)/.test(
    String(stem ?? "").replace(/\s+/g, ""),
  );
}

// "속하지 않는", "관련 없는" 같은 부정 질문까지 넓게 잡는 추정식. 작성자가 negativeQuestion을
// 직접 정하고, 이 추정과 다르면 경고로만 알린다.
export function looksNegative(stem) {
  const compact = String(stem ?? "").replace(/\s+/g, "");
  // 부정어 뒤에 조사 없이 질문이 끝나는 경우만 잡는다. "오류 없는 전송을 보장하는 계층은?"처럼
  // 부정어 뒤에 을·를·에가 이어지면 긍정 질문이다.
  return asksForIncorrect(compact) || /(않[는은]|없는|아닌|무관한)[^을를에]{0,10}[은는가]\??$/.test(compact);
}

export function verdictFor(question, index, negative) {
  const isAnswer = index + 1 === question.answer;
  return (negative ? !isAnswer : isAnswer) ? "O" : "X";
}

export function expectedVerdict(question, index) {
  return verdictFor(question, index, looksNegative(question.stem));
}

export function declaredNegative(source, questionId) {
  return source.occurrenceNegativeQuestion?.[questionId] ?? source.negativeQuestion;
}

export function sameOptions(left, right) {
  return (
    left.answer === right.answer &&
    left.options.length === right.options.length &&
    left.options.every((option, index) => normalize(option) === normalize(right.options[index]))
  );
}

function sentences(text) {
  return String(text ?? "")
    .replace(/\*\*/g, "")
    .split(/(?<=[.!?])\s+/)
    .filter((part) => part.trim());
}

/** textFormat이 "markdown"인 해설의 코드(```…```, `…`)를 문장 검사에서 빼기 위해 "코드"로 바꾼다. */
function withoutMarkdownCode(text) {
  return String(text ?? "")
    .replace(/```[\s\S]*?```/g, "코드")
    .replace(/`[^`\n]+`/g, "코드")
    // 번호 목록 표시("1. ")는 문장 끝이 아니다. 문장 수를 셀 때 뺀다.
    .replace(/(^|\n)[ \t]*\d+[.)][ \t]+/g, "$1");
}

/**
 * source-data/explanations/<clusterId>.json 한 파일을 검사한다.
 * questions는 그 문항군의 모든 출제 회차, representative는 대표 회차다.
 * bannedPatterns는 시험별로 더하는 금지 표현(RegExp 배열)이다.
 * maxCoreParagraphs는 core 문단 수 상한이다(exam.config.json, 기본 4).
 */
export async function checkStructured({ clusterId, source, questions, representative, publicRoot, bannedPatterns = [], maxCoreParagraphs = 4 }) {
  const errors = [];
  const warnings = [];
  const fail = (type, extra = {}) => errors.push({ clusterId, type, ...extra });
  const warn = (type, extra = {}) => warnings.push({ clusterId, type, ...extra });

  if (source.clusterId !== undefined && source.clusterId !== clusterId) fail("structured-cluster-id");
  if (source.format !== undefined && source.format !== 2) fail("structured-format");
  // textFormat이 없으면 일반 글(**굵게**만 처리), "markdown"이면 화면이 마크다운으로 표시한다.
  if (source.textFormat !== undefined && source.textFormat !== "markdown") fail("structured-text-format");
  const markdown = source.textFormat === "markdown";
  const prose = (text) => (markdown ? withoutMarkdownCode(text) : String(text ?? ""));
  const { summary, options, core, prerequisites } = source;
  if (!Array.isArray(summary) || summary.length < 1 || summary.length > 3) {
    fail("structured-summary-count", { found: summary?.length });
  }
  const optionCount = representative?.options.length ?? 4;
  if (!Array.isArray(options) || options.length !== optionCount) {
    fail("structured-option-count", { found: options?.length, expected: optionCount });
    return { errors, warnings };
  }
  if (typeof source.negativeQuestion !== "boolean") fail("structured-negative-question-missing");
  if (!Array.isArray(core?.paragraphs) || core.paragraphs.length < 1 || core.paragraphs.length > maxCoreParagraphs) {
    fail("structured-core-paragraph-count", { found: core?.paragraphs?.length, max: maxCoreParagraphs });
  }
  // The screen renders only these core fields; anything else is silently invisible to students.
  const coreFields = new Set(["paragraphs", "table", "figure", "points", "pointsTitle"]);
  for (const key of Object.keys(core ?? {})) {
    if (!coreFields.has(key)) fail("structured-core-unknown-field", { field: key, fix: "put code (``` fence) or steps (1.) inside a paragraph" });
  }
  // 2026-11-25 간결 기준: 용어 칸은 본문에서 풀지 못한 용어만 넣으므로 비워도 된다. 마크다운(새 기준) 해설은 3개까지.
  const maxPrerequisites = markdown ? 3 : 5;
  if (!Array.isArray(prerequisites) || prerequisites.length > maxPrerequisites) {
    fail("structured-prerequisite-count", { found: prerequisites?.length, max: maxPrerequisites });
  }
  if ((core?.points ?? []).length > 6) fail("structured-too-many-points", { found: core.points.length });

  const texts = [];
  const paragraph = (where, text, maxSentences = 3) => {
    const value = String(text ?? "");
    if (!value.trim()) return fail("structured-empty-text", { where });
    texts.push([where, value]);
    // A numbered steps paragraph ("1. …" per line) is checked per step, not as one paragraph.
    // It may start with one bold label line (e.g. "**풀이**"), which is not counted as a sentence.
    const allLines = value.split("\n").filter((line) => line.trim());
    const labelled = allLines.length > 2 && /^\s*\*\*[^*]+\*\*:?\s*$/.test(allLines[0]);
    const lines = labelled ? allLines.slice(1) : allLines;
    const isSteps = lines.length > 1 && lines.every((line) => /^\s*\d+[.)]\s/.test(line));
    for (const part of isSteps ? lines : [value]) {
      const count = sentences(prose(part)).length;
      if (count > maxSentences) fail("structured-long-paragraph", { where, sentences: count, max: maxSentences });
    }
    for (const sentence of sentences(prose(value))) {
      if (sentence.length > 120) warn("structured-long-sentence", { where, length: sentence.length });
    }
  };

  (summary ?? []).forEach((text, index) => paragraph(`summary[${index}]`, text));
  (core?.paragraphs ?? []).forEach((text, index) => paragraph(`core.paragraphs[${index}]`, text));
  (core?.points ?? []).forEach((text, index) => paragraph(`core.points[${index}]`, text, 1));
  const terms = new Set();
  (prerequisites ?? []).forEach((item, index) => {
    const term = String(item?.term ?? "").trim();
    if (!term) fail("structured-prerequisite-term", { index: index + 1 });
    if (terms.has(term)) fail("structured-duplicate-prerequisite", { term });
    terms.add(term);
    paragraph(`prerequisites[${index}].description`, item?.description);
    paragraph(`prerequisites[${index}].relation`, item?.relation, 2);
  });

  // 핵심 개념이 전체 해설 문장을 그대로 되풀이하면 안 된다.
  const summaryKeys = new Set((summary ?? []).flatMap(sentences).map(normalize).filter((key) => key.length >= 15));
  (core?.paragraphs ?? []).forEach((text, index) => {
    if (sentences(text).some((sentence) => summaryKeys.has(normalize(sentence)))) {
      fail("structured-core-repeats-summary", { where: `core.paragraphs[${index}]` });
    }
  });

  const occurrenceOptions = source.occurrenceOptions ?? {};
  for (const id of Object.keys(occurrenceOptions)) {
    if (!questions.some((question) => question.id === id)) fail("structured-unknown-occurrence", { questionId: id });
  }
  for (const question of questions) {
    let questionOptions = occurrenceOptions[question.id];
    if (!questionOptions) {
      if (representative && !sameOptions(question, representative)) {
        fail("structured-occurrence-options-required", { questionId: question.id });
        continue;
      }
      questionOptions = options;
    }
    if (!Array.isArray(questionOptions) || questionOptions.length !== question.options.length) {
      fail("structured-occurrence-option-count", { questionId: question.id });
      continue;
    }
    const seen = new Map();
    questionOptions.forEach((option, index) => {
      paragraph(`${question.id}.options[${index}]`, option?.text, 4);
      if (normalize(option?.text).length < 30) {
        fail("structured-short-option", { questionId: question.id, option: index + 1 });
      }
      const negative = declaredNegative(source, question.id);
      if (index === 0 && typeof negative === "boolean" && negative !== looksNegative(question.stem)) {
        warn("structured-negative-question-differs-from-guess", { questionId: question.id, declared: negative });
      }
      const expected = verdictFor(question, index, negative);
      if (option?.verdict !== expected) {
        fail("structured-verdict-mismatch", {
          questionId: question.id,
          option: index + 1,
          found: option?.verdict,
          expected,
        });
      }
      for (const sentence of sentences(option?.text)) {
        const key = normalize(sentence);
        if (key.length < 15) continue;
        if (seen.has(key) && seen.get(key) !== index) {
          fail("structured-repeated-option-sentence", { questionId: question.id, option: index + 1 });
        }
        seen.set(key, index);
      }
    });
  }

  const table = core?.table;
  if (table) {
    if (!table.caption || !Array.isArray(table.columns) || table.columns.length < 2 || table.columns.length > 5) {
      fail("structured-table-header");
    }
    if (!Array.isArray(table.rows) || !table.rows.length || table.rows.length > 8) fail("structured-table-rows");
    (table.rows ?? []).forEach((row, index) => {
      if (!Array.isArray(row) || row.length !== table.columns?.length) {
        fail("structured-table-row", { row: index + 1 });
      }
      (row ?? []).forEach((cell, cellIndex) => texts.push([`core.table.rows[${index}][${cellIndex}]`, String(cell)]));
    });
    // 마크다운 해설은 표 제목·열 이름도 마크다운으로 표시하므로 같은 규칙으로 검사한다.
    if (markdown) {
      texts.push(["core.table.caption", String(table.caption ?? "")]);
      (table.columns ?? []).forEach((column, index) => texts.push([`core.table.columns[${index}]`, String(column)]));
    }
  }
  if (markdown) (prerequisites ?? []).forEach((item, index) => texts.push([`prerequisites[${index}].term`, String(item?.term ?? "")]));

  // 2026-11-25 간결 기준 분량(docs/EXPLANATION_GUIDE.md §2). 새 기준인 마크다운 해설에만 경고로 알린다.
  if (markdown) {
    const count = (list) => (list ?? []).reduce((sum, text) => sum + sentences(prose(text)).length, 0);
    if (count(summary) > 2) warn("structured-concise-summary", { sentences: count(summary), max: 2 });
    // A trailing "참고:" note and a code/steps paragraph (the core's aid) do not count toward the concise core limit.
    const coreParagraphs = (core?.paragraphs ?? []).filter((text) => !/^\s*참고:/.test(text) && !/```|(^|\n)1\. /.test(text));
    if (coreParagraphs.length > 2) warn("structured-concise-core", { paragraphs: coreParagraphs.length, max: 2 });
    if ((core?.points ?? []).length > 3) warn("structured-concise-points", { found: core.points.length, max: 3 });
    if (core?.table && core?.figure) warn("structured-concise-visuals");
    for (const question of questions) {
      (occurrenceOptions[question.id] ?? options).forEach((option, index) => {
        const found = sentences(prose(option?.text)).length;
        if (found > 2) warn("structured-concise-option", { questionId: question.id, option: index + 1, sentences: found, max: 2 });
      });
    }
    const visible = [
      ...(summary ?? []),
      ...(core?.paragraphs ?? []),
      ...(core?.points ?? []),
      ...(core?.table?.rows ?? []).flat(),
      ...options.map((option) => option?.text),
      ...(prerequisites ?? []).flatMap((item) => [item?.description, item?.relation]),
    ].reduce((sum, text) => sum + String(text ?? "").length, 0);
    if (visible > 1200) warn("structured-concise-length", { chars: visible, max: 1200 });
  }

  const figure = core?.figure;
  if (figure) {
    if (String(figure.alt ?? "").trim().length < 20) fail("structured-figure-alt");
    if (!figure.width || !figure.height) fail("structured-figure-size");
    if (!/^\.\/explanation-figures\/[a-z0-9-]+\.svg(?:\?v=[0-9a-f]+)?$/.test(String(figure.src ?? ""))) {
      fail("structured-figure-src", { src: figure.src });
    } else {
      const figurePath = path.join(publicRoot, String(figure.src).replace(/^\.\//, "").replace(/\?.*$/, ""));
      const svg = await readFile(figurePath, "utf8").catch(() => null);
      if (svg === null) fail("structured-figure-missing", { src: figure.src });
      else {
        if (!/<title[\s>]/.test(svg)) fail("structured-figure-title", { src: figure.src });
        if (/<script|xlink:href=["']https?:|href=["']https?:/i.test(svg)) {
          fail("structured-figure-external", { src: figure.src });
        }
        // 해설에 적은 크기와 그림의 viewBox 크기가 다르면 화면 비율이 틀어진다.
        const viewBox = svg.match(/viewBox=["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/);
        if (viewBox && (Number(viewBox[1]) !== figure.width || Number(viewBox[2]) !== figure.height)) {
          fail("structured-figure-size-mismatch", {
            src: figure.src,
            declared: `${figure.width}x${figure.height}`,
            viewBox: `${viewBox[1]}x${viewBox[2]}`,
          });
        }
      }
    }
  }

  const banned = [...commonBannedPatterns, ...bannedPatterns];
  for (const [where, rawText] of texts) {
    const text = prose(rawText);
    if (/[가-힣)][.!?][가-힣A-Za-z(]/.test(text)) fail("structured-missing-space", { where });
    if (markdown) {
      // 코드 밖의 제목·그림·HTML은 해설 칸의 모양을 깨므로 쓰지 않는다. 코드가 닫히지 않으면 아래 글이 모두 코드가 된다.
      if (/(^|\n)\s{0,3}#{1,6}\s/.test(text)) fail("structured-markdown-heading", { where });
      if (/!\[/.test(text)) fail("structured-markdown-image", { where });
      if (/<\/?[A-Za-z][^>]*>/.test(text)) fail("structured-markdown-html", { where });
      if (text.includes("`")) fail("structured-markdown-unclosed-code", { where });
      // 코드 밖의 역슬래시(\u, \$)와 홑별표(*.txt, * * *)는 마크다운이 지우거나 기울임으로 바꾼다. 코드로 감싼다.
      if (text.includes("\\")) fail("structured-markdown-backslash", { where });
      if (/(?<!\*)\*(?!\*)/.test(text)) fail("structured-markdown-asterisk", { where });
      // 표 칸·구별 포인트·관계 설명은 한 줄 자리라 목록·코드 블록 같은 여러 줄 마크다운을 넣지 않는다.
      if (/^(core\.table|core\.points|prerequisites\[\d+\]\.relation)/.test(where) && /\n/.test(rawText)) {
        fail("structured-markdown-inline-block", { where });
      }
    } else if (text.includes("`")) {
      // 일반 글 해설은 **굵게**만 처리하므로 백틱은 글자 그대로 보인다. 명령은 '…'로 감싼다.
      fail("structured-backtick", { where });
    }
    if (/ {2,}/.test(text)) fail("structured-double-space", { where });
    if ((text.match(/\*\*/g) ?? []).length % 2) fail("structured-unbalanced-emphasis", { where });
    if ((text.match(/\*\*[^*]+\*\*/g) ?? []).length > 4) warn("structured-heavy-emphasis", { where });
    // 원문 인용일 수 있으므로 경고만 한다. 해설 문장이면 "디렉터리"로 고친다.
    if (/디렉토리/.test(text)) warn("structured-glossary-directory", { where });
    // /dev/null is a valid Linux device path, not an unfilled data value.
    const placeholderText = text.replace(/(?<![\w/])\/dev\/null(?![\w/])/g, '/dev/zero');
    const pattern = banned.find((item) => item.test(item === nullPlaceholderPattern ? placeholderText : text));
    if (pattern) fail("structured-banned-phrase", { where, pattern: String(pattern) });
  }

  return { errors, warnings };
}
