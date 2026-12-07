import { describe, expect, it } from "vitest";
import type { FreNode } from "../../ast/index.js";
import {
    BooleanWrapperBox,
    HorizontalLayoutBox,
    LabelBox,
    NumberWrapperBox,
    PartListWrapperBox,
    PartWrapperBox,
    RefListWrapperBox,
    RefWrapperBox,
    StringWrapperBox,
    type Box,
} from "../../editor/index.js";

/** A node is only needed for box ids; the wrappers look up a property type that may be missing. */
function node(id: string): FreNode {
    return { freId: () => id, freLanguageConcept: () => "TestConcept" } as unknown as FreNode;
}

describe("Property wrapper boxes", () => {
    const wrappers: Array<[string, (n: FreNode, child: Box) => Box]> = [
        ["PartWrapperBox", (n, child) => new PartWrapperBox("ext", n, "role", "part", child)],
        ["PartListWrapperBox", (n, child) => new PartListWrapperBox("ext", n, "role", "parts", child)],
        ["RefWrapperBox", (n, child) => new RefWrapperBox("ext", n, "role", "ref", child)],
        ["RefListWrapperBox", (n, child) => new RefListWrapperBox("ext", n, "role", "refs", child)],
        ["StringWrapperBox", (n, child) => new StringWrapperBox("ext", n, "role", "name", child)],
        ["NumberWrapperBox", (n, child) => new NumberWrapperBox("ext", n, "role", "count", child)],
        ["BooleanWrapperBox", (n, child) => new BooleanWrapperBox("ext", n, "role", "flag", child)],
    ];

    it.each(wrappers)("%s is the parent of the box it wraps", (_name, wrap) => {
        const n = node("n1");
        const child = new LabelBox(n, "child", "child");
        const wrapper = wrap(n, child);
        expect(child.parent).toBe(wrapper);
    });

    it("lets a box inside a wrapper find the root of the box tree", () => {
        const n = node("n1");
        const child = new LabelBox(n, "child", "child");
        const wrapper = new PartWrapperBox("ext", n, "wrapper", "part", child);
        const root = new HorizontalLayoutBox(n, "root", [wrapper]);
        expect(child.root).toBe(root);
    });

    it("lets keyboard navigation leave a wrapper for the next box to its right", () => {
        const n = node("n1");
        const inside = new LabelBox(n, "inside", "inside", { selectable: true });
        const wrapper = new PartWrapperBox("ext", n, "wrapper", "part", inside);
        const after = new LabelBox(n, "after", "after", { selectable: true });
        new HorizontalLayoutBox(n, "root", [wrapper, after]);
        expect(inside.nextLeafRight).toBe(after);
    });
});
