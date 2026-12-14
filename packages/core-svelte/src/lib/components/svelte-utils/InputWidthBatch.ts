/**
 * Sizes text inputs to their content, measuring all the inputs that ask in the same turn together.
 *
 * An input is sized by writing its text into a hidden span and reading the span's width. Reading a
 * width right after a write forces the browser to lay out the page first. When many inputs are
 * drawn at once (expanding a large model), measuring each in turn lays out the page once per input,
 * each time a bigger page: on a design with about a thousand inputs and 120,000 elements, about 8
 * seconds on a developer machine. Here every waiting input's text is written first and then every
 * width read, so the page is laid out once per batch.
 *
 * The batch runs in a microtask, after the effects that asked have run and before the browser
 * paints, so a field is never shown at the wrong width.
 */

type WidthRequest = { value: string; apply: (width: string) => void };

const waiting = new Map<HTMLSpanElement, WidthRequest>();
let batchQueued = false;

/** The text the span measures: the input's text, else its placeholder, else a space. */
function measuredText(text: string | undefined, placeholder: string | undefined): string {
    if (text && text.length > 0) return text;
    if (placeholder && placeholder.length > 0) return placeholder;
    return " ";
}

/**
 * Asks for the width an input needs for `text` (or its placeholder), measured with `widthSpan`;
 * `apply` receives it as a CSS width. A later request for the same span replaces an earlier one
 * that has not been measured yet.
 */
export function requestInputWidth(
    text: string | undefined,
    placeholder: string | undefined,
    widthSpan: HTMLSpanElement,
    apply: (width: string) => void,
): void {
    waiting.set(widthSpan, { value: measuredText(text, placeholder), apply });
    if (!batchQueued) {
        batchQueued = true;
        queueMicrotask(measureWaiting);
    }
}

function measureWaiting(): void {
    batchQueued = false;
    const batch = [...waiting].filter(([span]) => span.isConnected);
    waiting.clear();
    // All writes, then all reads: the first read lays the page out, the rest reuse that layout.
    // textContent encodes any HTML in the text.
    for (const [span, request] of batch) span.textContent = request.value;
    const widths = batch.map(([span]) => span.offsetWidth);
    // Small buffer for the caret.
    batch.forEach(([, request], i) => request.apply(`${widths[i] + 2}px`));
}
