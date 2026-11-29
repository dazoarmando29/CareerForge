import { describe, expect, it } from "vitest";
import { htmlToText, assertSafeUrl } from "@/lib/research/search";

describe("htmlToText", () => {
  it("strips scripts, styles and tags, keeps visible text", () => {
    const html = `
      <html><head><style>body { color: red }</style>
      <script>alert('xss')</script></head>
      <body><h1>Acme Corp</h1><p>We build&nbsp;things &amp; stuff.</p>
      <script>document.write('bad')</script></body></html>`;
    const text = htmlToText(html);
    expect(text).toContain("Acme Corp");
    expect(text).toContain("build things & stuff");
    expect(text).not.toContain("alert");
    expect(text).not.toContain("color: red");
    expect(text).not.toContain("document.write");
  });

  it("neutralizes markup from untrusted pages", () => {
    const text = htmlToText('<img src=x onerror="steal()">Hello<b>World</b>');
    expect(text).not.toContain("onerror");
    expect(text).toContain("Hello World");
  });
});

describe("assertSafeUrl (SSRF guard)", () => {
  it("rejects non-http protocols", async () => {
    await expect(assertSafeUrl("file:///C:/Windows/System32")).rejects.toThrow(/http/i);
    await expect(assertSafeUrl("ftp://example.com")).rejects.toThrow();
  });

  it("rejects localhost and internal hostnames", async () => {
    await expect(assertSafeUrl("http://localhost:3000")).rejects.toThrow(/internal/i);
    await expect(assertSafeUrl("http://db.internal")).rejects.toThrow();
  });

  it("rejects literal private IP addresses", async () => {
    await expect(assertSafeUrl("http://127.0.0.1")).rejects.toThrow();
    await expect(assertSafeUrl("http://10.0.0.5")).rejects.toThrow();
    await expect(assertSafeUrl("http://192.168.1.1")).rejects.toThrow();
    await expect(assertSafeUrl("http://172.16.0.1")).rejects.toThrow();
    await expect(assertSafeUrl("http://169.254.169.254")).rejects.toThrow();
    await expect(assertSafeUrl("http://[::1]")).rejects.toThrow();
  });

  it("rejects malformed URLs", async () => {
    await expect(assertSafeUrl("not a url")).rejects.toThrow(/invalid/i);
  });

  it("accepts public https URLs", async () => {
    const url = await assertSafeUrl("https://www.example.com/about");
    expect(url.hostname).toBe("www.example.com");
  });
});
