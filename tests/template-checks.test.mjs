// Self-contained tests for the shared explanation validator (no project data needed).
// Run with `node --test tests/template-checks.test.mjs`.
import test from "node:test";
import assert from "node:assert/strict";
import { checkStructured } from "../scripts/lib/structured-explanation-checks.mjs";

const question = {
  id: "20990101-q01",
  clusterId: "0000000000000001",
  stem: "다음 중 파일을 하위 디렉터리까지 한 번에 권한 변경하는 명령은?",
  options: ["chmod -v 755 data", "chmod -c 755 data", "chmod -r 755 data", "chmod -R 755 data"],
  answer: 4,
};

const base = () => ({
  clusterId: question.clusterId,
  format: 2,
  textFormat: "markdown",
  negativeQuestion: false,
  summary: ["정답은 ④ `chmod -R 755 data`입니다. 하위 항목까지 바꾸는 옵션은 대문자 `-R`입니다."],
  core: {
    paragraphs: ["`chmod`는 권한을 바꾸는 명령입니다. `-R`을 붙이면 디렉터리 안의 모든 항목까지 바꿉니다."],
  },
  options: [
    { verdict: "X", text: "`-v`는 처리한 파일마다 결과를 출력하는 옵션입니다. 바꾸는 범위를 하위 내용까지 넓히지는 않습니다." },
    { verdict: "X", text: "`-c`는 권한이 실제로 바뀐 파일만 출력하는 옵션입니다. 이것도 바꾸는 범위와는 관계가 없습니다." },
    { verdict: "X", text: "소문자 `-r`은 옵션이 아니라 읽기 권한을 빼라는 권한 지정으로 해석됩니다. 하위 항목까지 바꾸는 기능이 아닙니다." },
    { verdict: "O", text: "`-R`은 지정한 디렉터리부터 그 안의 모든 하위 항목까지 같은 권한을 적용합니다. 그래서 문제의 요구와 맞습니다." },
  ],
  prerequisites: [],
  review: { status: "reviewed", checkedAt: "2099-01-01", checkedOccurrences: [question.id], sources: ["테스트"] },
});

const run = (source) => checkStructured({ clusterId: question.clusterId, source, questions: [question], representative: question, publicRoot: "." });
const types = (result) => result.errors.map((error) => error.type);

test("a minimal concise explanation passes", async () => {
  const result = await run(base());
  assert.deepEqual(types(result), []);
});

test("unknown core fields are rejected (the screen would not show them)", async () => {
  const source = base();
  source.core.codeBlocks = [{ caption: "예시", code: "chmod -R 755 data" }];
  assert.ok(types(await run(source)).includes("structured-core-unknown-field"));
});

test("a code block inside a paragraph is allowed", async () => {
  const source = base();
  source.core.paragraphs.push("예를 들어 아래처럼 입력합니다.\n\n```\n$ chmod -R 755 data\n```");
  assert.deepEqual(types(await run(source)), []);
});

test("numbered steps are sentence-checked per step", async () => {
  const source = base();
  source.core.paragraphs.push("1. 첫째 단계입니다. 설명을 덧붙입니다.\n2. 둘째 단계입니다. 설명을 덧붙입니다.\n3. 셋째 단계입니다.");
  assert.deepEqual(types(await run(source)), []);
});

test("a trailing 참고 note does not trigger the concise-core warning", async () => {
  const source = base();
  source.core.paragraphs.push("두 번째 문단입니다.", "참고: 공식 문서에는 다른 표기도 있습니다.");
  const result = await run(source);
  assert.ok(!result.warnings.some((warning) => warning.type === "structured-concise-core"));
});

test("a numbered steps paragraph may start with one bold label line", async () => {
  const source = base();
  source.core.paragraphs.push("**풀이**\n1. 첫째 단계입니다. 설명을 덧붙입니다.\n2. 둘째 단계입니다. 설명을 덧붙입니다. 하나 더 씁니다.\n3. 셋째 단계입니다.");
  assert.deepEqual(types(await run(source)), []);
});

test("the core paragraph cap follows maxCoreParagraphs (default 4)", async () => {
  const source = base();
  source.core.paragraphs.push("둘째 문단입니다.", "셋째 문단입니다.", "넷째 문단입니다.", "다섯째 문단입니다.");
  assert.ok(types(await run(source)).includes("structured-core-paragraph-count"));
  const wider = await checkStructured({ clusterId: question.clusterId, source, questions: [question], representative: question, publicRoot: ".", maxCoreParagraphs: 6 });
  assert.ok(!wider.errors.some((error) => error.type === "structured-core-paragraph-count"));
});
