import { describe, expect, it } from "vitest";
import { teaserOf, wordCount } from "./teaser";

describe("teaser", () => {
  it("takes the opening paragraphs and skips headings and images", () => {
    const md = "# Title\n\n![cover](x.png)\n\nFirst paragraph here.\n\nSecond one.\n\n## Part 2\n\nThird.";
    expect(teaserOf(md, 40)).toBe("First paragraph here.\n\nSecond one.");
  });
  it("cuts a long first paragraph at a word", () => {
    expect(teaserOf("word ".repeat(300), 30)).toMatch(/^(word ){5,6}word…$|^(word ){1,}word…$/);
    expect(teaserOf("word ".repeat(300), 30).length).toBeLessThanOrEqual(31);
  });
  it("counts words", () => {
    expect(wordCount("It's a 2-step guide.")).toBe(4);
  });
});
