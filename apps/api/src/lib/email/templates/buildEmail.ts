import type { EmailContent } from "../types";

type EmailBlock = string | { code: string };

const HTML_ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, (character) => HTML_ENTITIES[character] ?? "");

const renderBlock = (block: EmailBlock): string =>
  typeof block === "string"
    ? `<p>${escapeHtml(block)}</p>`
    : `<p style="font-size:32px;font-weight:bold;letter-spacing:6px">${escapeHtml(block.code)}</p>`;

/** Builds both bodies from the same blocks and escapes them for HTML. */
export const buildEmail = (
  subject: string,
  blocks: EmailBlock[],
): EmailContent => ({
  subject,
  text: blocks
    .map((block) => (typeof block === "string" ? block : block.code))
    .join("\n\n"),
  html: `<!doctype html><html lang="en"><body style="font-family:sans-serif;font-size:16px;line-height:1.5">${blocks.map(renderBlock).join("")}</body></html>`,
});
