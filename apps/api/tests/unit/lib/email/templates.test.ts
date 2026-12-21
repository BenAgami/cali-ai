import { renderEmail } from "../../../../src/lib/email/templates";

const CODE_TEMPLATES = [
  "verification-code",
  "password-reset-code",
  "deletion-code",
] as const;

describe("renderEmail", () => {
  it.for(CODE_TEMPLATES)(
    "%s has the code, its expiry and how to ignore it in both bodies",
    (template) => {
      const { subject, text, html } = renderEmail({
        template,
        variables: { code: "012345", expiresInMinutes: 10 },
      });

      expect(text).toContain("012345");
      expect(html).toContain("012345");
      expect(text).toContain("valid for 10 minutes");
      expect(html).toContain("valid for 10 minutes");
      expect(text).toContain("you can ignore this email");
      expect(html).toContain("you can ignore this email");
      expect(subject).not.toContain("012345");
    },
  );

  it.for(CODE_TEMPLATES)("%s escapes its variables in HTML", (template) => {
    const { html } = renderEmail({
      template,
      variables: { code: `<b>"&'`, expiresInMinutes: 10 },
    });

    expect(html).toContain("&lt;b&gt;&quot;&amp;&#39;");
    expect(html).not.toContain("<b>");
  });

  it.for([
    ["password-changed", "was just changed"],
    ["account-deleted", "was deleted"],
  ] as const)("%s says what happened", ([template, expected]) => {
    const { subject, text, html } = renderEmail({ template, variables: {} });

    expect(subject).not.toBe("");
    expect(text).toContain(expected);
    expect(html).toContain(expected);
  });
});
