import { FORM_ANALYSIS_EXERCISES } from "@repo/common";

import { getRubric } from "../../../../src/metrics/rubrics";

const BANNED_PATTERNS: RegExp[] = [
  /\d/,
  /°|\bdeg(rees?)?\b/i,
  /\b(valgus|varus|injur\w*|pain\w*|diagnos\w*|medical|physio\w*|rehab\w*|bmi|body fat|overweight|underweight)\b/i,
  /\b(kg|kilograms?|lbs?|pounds|cm|centimet(?:er|re)s?)\b/i,
  /\b(your (?:height|size|build|stature|weight)|you weigh|you(?:'re| are) (?:tall|short|heavy|light|big|small))\b/i,
];

const rubricTexts = FORM_ANALYSIS_EXERCISES.flatMap((code) => {
  const rubric = getRubric(code);
  const rules = [...rubric.repTags, ...rubric.setTags];
  return [
    ...rules.flatMap((rule) =>
      [rule.label, rule.cue, rule.beginnerCue, ...rule.detail]
        .filter((text): text is string => text !== undefined)
        .map((text) => ({ where: `${code} ${rule.tag}`, text })),
    ),
    ...rubric.linkedPairs.flatMap((pair) =>
      pair.text.map((text) => ({
        where: `${code} ${pair.tags.join("+")}`,
        text,
      })),
    ),
    { where: `${code} fullRangeText`, text: rubric.positives.fullRangeText },
  ];
});

describe("rubric template text", () => {
  it.each(rubricTexts)("$where: $text", ({ text }) => {
    expect(text.trim()).toBe(text);
    expect(text.length).toBeGreaterThan(0);
    for (const pattern of BANNED_PATTERNS) {
      expect(text).not.toMatch(pattern);
    }
  });

  it.each(FORM_ANALYSIS_EXERCISES)(
    "%s: every linked pair names two of its own tags",
    (code) => {
      const rubric = getRubric(code);
      const tags = [...rubric.repTags, ...rubric.setTags].map((r) => r.tag);
      for (const pair of rubric.linkedPairs) {
        expect(pair.tags[0]).not.toBe(pair.tags[1]);
        expect(tags).toEqual(expect.arrayContaining(pair.tags));
      }
    },
  );
});
