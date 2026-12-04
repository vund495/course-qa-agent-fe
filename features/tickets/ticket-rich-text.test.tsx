import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { TicketMessageText } from "./ticket-rich-text";

describe("TicketMessageText", () => {
  it("renders http(s) links as safe anchors", () => {
    const html = renderToStaticMarkup(
      <TicketMessageText text="See [the docs](https://example.com/a?b=1) for details." />,
    );
    expect(html).toContain('href="https://example.com/a?b=1"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain("the docs");
  });

  it("keeps unsupported link schemes as plain text", () => {
    const html = renderToStaticMarkup(
      <TicketMessageText text="[click](javascript:alert(1))" />,
    );
    expect(html).not.toContain("href=");
    expect(html).toContain("javascript:alert(1)");
  });

  it("renders nested marks so formats can be combined", () => {
    const boldItalic = renderToStaticMarkup(
      <TicketMessageText text="***bold italic***" />,
    );
    expect(boldItalic).toContain("<strong><em>bold italic</em></strong>");

    const boldHighlight = renderToStaticMarkup(
      <TicketMessageText text="**==bold highlight==**" />,
    );
    expect(boldHighlight).toContain("<strong><mark");
    expect(boldHighlight).toContain("bold highlight");
    expect(boldHighlight).toContain("</mark></strong>");
  });

  it("renders bold that wraps an italic run", () => {
    const html = renderToStaticMarkup(
      <TicketMessageText text="**bold and *italic***" />,
    );
    expect(html).toContain("<strong>bold and <em>italic</em></strong>");
  });

  it("renders highlight and keeps code spans literal", () => {
    const html = renderToStaticMarkup(
      <TicketMessageText text="==important== and `**raw**`" />,
    );
    expect(html).toContain("<mark");
    expect(html).toContain("important");
    expect(html).toContain("**raw**");
    expect(html).not.toContain("<strong>raw</strong>");
  });

  it("keeps unclosed markers as literal text", () => {
    const html = renderToStaticMarkup(<TicketMessageText text="**not closed" />);
    expect(html).toContain("**not closed");
    expect(html).not.toContain("<strong>");
  });
});
