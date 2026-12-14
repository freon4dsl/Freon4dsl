import { describe, expect, it } from "vitest";
import type { FreNode } from "../../ast/index.js";
import { BoxFactory, type FreEditor, type SelectBox, type SelectOption } from "../../editor/index.js";
import { BehaviorExecutionResult } from "../../editor/util/index.js";

/** A node is only needed for the box cache's key. */
function node(id: string): FreNode {
    return { freId: () => id, freLanguageConcept: () => "TestConcept" } as unknown as FreNode;
}

const editor = {} as FreEditor;
const options = (...ids: string[]): SelectOption[] => ids.map((id) => ({ id, label: id }));

type Factory = (n: FreNode, getOptions: (editor: FreEditor) => SelectOption[]) => SelectBox;
const factories: Array<[string, Factory]> = [
    ["select", (n, getOptions) => BoxFactory.select(n, "role", "+", getOptions, () => null, () => BehaviorExecutionResult.EXECUTED)],
    ["reference", (n, getOptions) => BoxFactory.reference(n, "role", "+", getOptions, () => null, () => BehaviorExecutionResult.EXECUTED)],
];

describe("A cached select box takes the options of its latest drawing", () => {
    it.each(factories)("BoxFactory.%s gives the options passed most recently", (_name, make) => {
        const n = node("latest-options");
        const first = make(n, () => options("first"));
        const second = make(n, () => options("second"));

        expect(second).toBe(first);
        expect(second.getOptions(editor).map((o) => o.id)).toEqual(["second"]);
    });

    it.each(factories)("BoxFactory.%s keeps no earlier drawing's options function", (_name, make) => {
        // A drawing's options function holds that drawing (in Svelte, its component and elements);
        // a box that kept the first one kept that drawing for as long as the box was cached.
        const n = node("no-earlier-function");
        const firstOptions = () => options("first");
        make(n, firstOptions);
        const box = make(n, () => options("second"));

        expect(Object.values(box)).not.toContain(firstOptions);
    });

    it.each(factories)("BoxFactory.%s still removes duplicate options when it reuses a box", (_name, make) => {
        const n = node("unique-on-reuse");
        make(n, () => options("a"));
        const box = make(n, () => options("a", "b", "a"));

        expect(box.getOptions(editor).map((o) => o.id)).toEqual(["a", "b"]);
    });
});
