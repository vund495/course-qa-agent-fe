import { describe, expect, it } from "vitest";
import { isTrivialOrOffTopicChat, PREDEFINED_CATEGORIES } from "./content-gap-overview-card";

describe("ContentGapOverviewCard helpers", () => {
  it("filters only pure greetings and keeps valid Python/Vietnamese questions with 'python' or 'hi'", () => {
    expect(isTrivialOrOffTopicChat("hi")).toBe(true);
    expect(isTrivialOrOffTopicChat("Hello!")).toBe(true);
    expect(isTrivialOrOffTopicChat("Xin chào")).toBe(true);
    expect(isTrivialOrOffTopicChat("ok")).toBe(true);

    // Must never filter course questions containing "python" or substring "hi"
    expect(
      isTrivialOrOffTopicChat(
        "Khi nào thì dùng Precision thay vì Accuracy trong khóa Python AI?",
      ),
    ).toBe(false);
    expect(
      isTrivialOrOffTopicChat(
        "Which chunking strategy works best for RAG Foundation in Python?",
      ),
    ).toBe(false);
    expect(
      isTrivialOrOffTopicChat("Thầy cô cho em hỏi lịch thi Final Exam ạ?"),
    ).toBe(false);
  });

  it("exposes all 7 standardized gap categories including Web Search Telemetry", () => {
    expect(PREDEFINED_CATEGORIES.map((c) => c.key)).toEqual([
      "materials",
      "exercises",
      "theory",
      "debugging",
      "telemetry",
      "enrichment",
      "others",
    ]);
  });
});
