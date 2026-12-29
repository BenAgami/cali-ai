import { getEmailCompletion } from "@repo/common";

describe("getEmailCompletion", () => {
  it.for([
    ["ben@", "gmail.com"],
    ["ben@g", "mail.com"],
    ["ben@G", "mail.com"],
    ["ben@y", "ahoo.com"],
    ["ben@out", "look.com"],
    ["ben@h", "otmail.com"],
    ["ben@icloud.", "com"],
  ])("completes %j with %j", ([email, completion]) => {
    expect(getEmailCompletion(email)).toBe(completion);
  });

  it.for([
    "",
    "ben",
    "@",
    "@g",
    "ben@gmail.com",
    "ben@gmail.com.",
    "ben@example",
    "ben@@g",
    "ben levi@g",
  ])("suggests nothing for %j", (email) => {
    expect(getEmailCompletion(email)).toBe("");
  });
});
