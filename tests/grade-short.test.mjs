// Node 24 strips TypeScript types, so the app's grader is tested directly.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { gradeShort, partMatches } from "../lib/grade-short.ts";

const bank = JSON.parse(readFileSync(new URL("../public/data/question-bank.json", import.meta.url), "utf8"));
const short = bank.questions.filter((question) => question.type === "short");

test("every source answer matches itself part by part", () => {
  for (const question of short) {
    const inputs = question.answerParts.map((part) => part.text);
    assert.equal(gradeShort(inputs, question.answerParts).auto, true, `${question.id}: ${question.answerText}`);
  }
});

test("bank shape: 110 questions, 34 choice with 4 options, every short has parts", () => {
  assert.equal(bank.questions.length, 110);
  const choice = bank.questions.filter((question) => question.type === "choice");
  assert.equal(choice.length, 34);
  for (const question of choice) {
    assert.equal(question.options.length, 4, question.id);
    assert.ok(question.answer >= 1 && question.answer <= 4, question.id);
  }
  for (const question of short) assert.ok(question.answerParts.length >= 1, question.id);
  for (const question of bank.questions) assert.ok(question.sourceExplanation.length > 5, question.id);
});

const answer = (number, part = 0) => bank.questions.find((q) => q.number === number).answerParts[part].text;

test("equivalent notations are accepted", () => {
  assert.ok(partMatches("(2, 4)", answer(8, 0)));
  assert.ok(partMatches("torch.Size([2,4])", answer(8, 0)));
  assert.ok(partMatches("[2, 4]", answer(8, 0)));
  assert.ok(partMatches("1520", answer(47, 1)));
  assert.ok(partMatches("1,520", answer(47, 1)));
  assert.ok(partMatches("0.5", answer(34)));
  assert.ok(partMatches("70%", answer(63)));
  assert.ok(partMatches("0.7", answer(63)));
  assert.ok(partMatches("-0.6", answer(41, 1)));
  assert.ok(partMatches("tensor([1, -1], dtype=torch.int32)", answer(10)));
  assert.ok(partMatches("tensor([[-0.5, 0.3]])", answer(18)));
  assert.ok(partMatches("[4, 7, 9]", answer(20, 0)));
  assert.ok(partMatches("indices = [1, 0, 1]", answer(20, 1)));
  assert.ok(partMatches("5", answer(90, 0)));
  assert.ok(partMatches("5x13", answer(91)));
  assert.ok(partMatches("false", answer(32)));
  assert.ok(partMatches("[2.0, 2.0, 2.0]".replace(/,/g, ""), answer(31)));
});

test("different answers are not auto-graded as correct", () => {
  assert.equal(partMatches("float32", answer(6)), false);
  assert.equal(partMatches("(2, 4)", answer(8, 1)), false);
  assert.equal(partMatches("1500", answer(47, 1)), false);
  assert.equal(partMatches("", answer(46)), false);
  assert.equal(partMatches("13", answer(91)), false);
  assert.equal(partMatches("True", answer(32)), false);
});

test("separators, outer brackets and bare tensor wrappers are optional", () => {
  assert.ok(partMatches("2 4", answer(8, 0)));
  assert.ok(partMatches("2, 4", answer(8, 0)));
  assert.ok(partMatches("20", answer(25, 0)));
  assert.ok(partMatches("[2, 2, 2]", answer(31)));
  assert.ok(partMatches("[-1, 0]", answer(19)));
  assert.ok(partMatches("[[-0.5, 0.3]]", answer(18)));
  assert.ok(partMatches("100 200 300 400", answer(73)));
  assert.ok(partMatches("100,200,300,400", answer(73)));
  assert.ok(partMatches("28 14 10 5 1", answer(108)));
  assert.ok(partMatches("(1,6,26,26) (1,6,13,13) (1,16,11,11) (1,16,5,5)", answer(69)));
  assert.ok(partMatches("101770", answer(54)));
});

test("structure and order still matter", () => {
  assert.equal(partMatches("(4, 2)", answer(8, 0)), false);
  assert.equal(partMatches("[0, 2, 3, 0]", answer(22, 0)), false);
  assert.equal(partMatches("[-0.5, 0.3]", answer(18)), false);
  assert.equal(partMatches("[1, -1]", answer(10)), false);
  assert.equal(partMatches("(2, 10)", answer(25, 0)), false);
  assert.equal(partMatches("28 14 10 5", answer(108)), false);
  assert.equal(partMatches("1", answer(14, 1)), false);
});
