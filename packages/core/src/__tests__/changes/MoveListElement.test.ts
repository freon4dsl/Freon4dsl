import { describe, test, expect } from "vitest";
import { CoreConfig, FREON } from "../../environment/index.js"
import { moveListElement } from "../../editor/util/ListUtil.js"
import { type Calculator, CalculatorModel, Calculator as CalculatorConcept, InputField, initializeLanguage } from "./reference-change-model/internal.js"

function calculatorWith(...names: string[]): Calculator {
    let calc: Calculator;
    FREON.astChanger.change(() => {
        calc = CalculatorConcept.create({ name: "unit", inputFields: names.map((name) => InputField.create({ name })) })
        CalculatorModel.create({ name: "model", calc: [calc] })
    })
    return calc;
}

function names(calc: Calculator): string[] {
    return calc.inputFields.map((f) => f.name);
}

/** Dropping a dragged item on another item of the same list puts it just before that item. */
describe("moveListElement", () => {
    CoreConfig.initialize(null, null)
    initializeLanguage();

    test(" moving an item up puts it before the item it is dropped on", () => {
        const calc = calculatorWith("A", "B", "C", "D");
        moveListElement(calc, calc.inputFields[3], "inputFields", 1);
        expect(names(calc)).toEqual(["A", "D", "B", "C"]);
    })

    test(" moving an item up onto the first item puts it first", () => {
        const calc = calculatorWith("A", "B", "C", "D");
        moveListElement(calc, calc.inputFields[2], "inputFields", 0);
        expect(names(calc)).toEqual(["C", "A", "B", "D"]);
    })

    test(" moving an item down puts it before the item it is dropped on", () => {
        const calc = calculatorWith("A", "B", "C", "D");
        moveListElement(calc, calc.inputFields[0], "inputFields", 2);
        expect(names(calc)).toEqual(["B", "A", "C", "D"]);
    })

    test(" dropping an item after the last item puts it last", () => {
        const calc = calculatorWith("A", "B", "C", "D");
        moveListElement(calc, calc.inputFields[1], "inputFields", 4);
        expect(names(calc)).toEqual(["A", "C", "D", "B"]);
    })

    test(" dropping an item on itself leaves the list as it was", () => {
        const calc = calculatorWith("A", "B", "C", "D");
        moveListElement(calc, calc.inputFields[2], "inputFields", 2);
        expect(names(calc)).toEqual(["A", "B", "C", "D"]);
    })
})
