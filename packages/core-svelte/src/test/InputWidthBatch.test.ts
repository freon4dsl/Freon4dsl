// Kept outside src/lib, which svelte-package publishes.
import { describe, expect, it } from "vitest";
import { requestInputWidth } from "../lib/components/svelte-utils/InputWidthBatch.js";

/** A stand-in for a measuring span that records every write and read, in order. */
function fakeSpan(log: string[], name: string, widthOf: (text: string) => number, connected = true) {
    let text = "";
    return {
        isConnected: connected,
        set textContent(value: string) {
            text = value;
            log.push(`write ${name}`);
        },
        get textContent() {
            return text;
        },
        get offsetWidth() {
            log.push(`read ${name}`);
            return widthOf(text);
        },
    } as unknown as HTMLSpanElement;
}

const flush = () => new Promise<void>((resolve) => queueMicrotask(resolve));

describe("Input widths requested together are measured with one layout", () => {
    it("writes every text before reading any width", async () => {
        const log: string[] = [];
        const widths: Record<string, string> = {};
        for (const name of ["a", "b", "c"]) {
            const span = fakeSpan(log, name, (t) => t.length * 10);
            requestInputWidth(`text ${name}`, undefined, span, (w) => (widths[name] = w));
        }
        expect(log).toEqual([]);

        await flush();

        expect(log).toEqual(["write a", "write b", "write c", "read a", "read b", "read c"]);
        expect(widths).toEqual({ a: "62px", b: "62px", c: "62px" });
    });

    it("measures a field once, with its latest text, when it asks twice before the batch runs", async () => {
        const log: string[] = [];
        const widths: string[] = [];
        const span = fakeSpan(log, "a", (t) => t.length * 10);
        requestInputWidth("ab", undefined, span, (w) => widths.push(w));
        requestInputWidth("abcd", undefined, span, (w) => widths.push(w));

        await flush();

        expect(log).toEqual(["write a", "read a"]);
        expect(widths).toEqual(["42px"]);
    });

    it("sizes an empty field by its placeholder, and an empty one without a placeholder by a space", async () => {
        const widths: string[] = [];
        requestInputWidth("", "+ name", fakeSpan([], "a", (t) => t.length * 10), (w) => widths.push(w));
        requestInputWidth(undefined, "", fakeSpan([], "b", (t) => t.length * 10), (w) => widths.push(w));

        await flush();

        expect(widths).toEqual(["62px", "12px"]);
    });

    it("skips a field removed from the page before the batch runs", async () => {
        const log: string[] = [];
        const widths: string[] = [];
        requestInputWidth("gone", undefined, fakeSpan(log, "a", () => 50, false), (w) => widths.push(w));

        await flush();

        expect(log).toEqual([]);
        expect(widths).toEqual([]);
    });
});
