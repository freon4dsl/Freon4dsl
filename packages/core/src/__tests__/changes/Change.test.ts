import { runInAction } from "mobx";
import { type FreUndoManager } from "../../change-manager/FreUndoManager.js"
import { CoreConfig, FREON } from "../../environment/index.js"
import { notNullOrUndefined } from "../../util/index.js"
import { UndoModel } from "./change-model/UndoModel.js";
import { UndoUnit } from "./change-model/UndoUnit.js";
import { UndoPart } from "./change-model/UndoPart.js";
import { type FreDelta, FreTransactionDelta } from "../../change-manager/index.js"
import { type FreModelUnit } from "../../ast/index.js"
import { describe, it, expect, beforeEach } from "vitest";

/*
 ** WARNING: expose the private parts of the undo manager for testing purposes only
 */
function getUndoStackPerUnit(manager: FreUndoManager, unit?: FreModelUnit): FreDelta[] {
    if (notNullOrUndefined(unit)) {
        return manager["undoManagerPerUnit"].get(unit.freId())["undoStack"];
    } else {
        return manager["modelUndoManager"]["undoStack"];
    }
}

/*
 ** WARNING: expose the private parts of the undo manager for testing purposes only
 */
function getRedoStackPerUnit(manager: FreUndoManager, unit?: FreModelUnit): FreDelta[] {
    if (notNullOrUndefined(unit)) {
        return manager["undoManagerPerUnit"].get(unit.freId())["redoStack"]
    } else {
        return manager["modelUndoManager"]["redoStack"]
    }
}

/**
 * WARNING: These tests are using "under the hood" functionality like `AST` and `FREON.modelManager["undoManager"]`
 */
describe("Change and Undo Manager", () => {
    let part1: UndoPart = null;
    let part2: UndoPart = null;
    let part3: UndoPart = null;
    let part4: UndoPart = null;
    let part5: UndoPart = null;
    let part6: UndoPart = null;
    let unit: UndoUnit = null;
    // let model: UndoModel = null;
    CoreConfig.initialize(null, null)
    const manager: FreUndoManager = FREON.astChanger["undoManager"] as FreUndoManager;

    beforeEach(() => {
        manager.cleanAllStacks();
        // create a simple model where some actions cannot be un-done and re-done
        runInAction( () => {
            part1 = UndoPart.create({ name: "part1" });
            part2 = UndoPart.create({ name: "part2" });
            part3 = UndoPart.create({ name: "part3" });
            part4 = UndoPart.create({ name: "part4" });
            part5 = UndoPart.create({ name: "part5" });
            part6 = UndoPart.create({ name: "part6" });
            unit = UndoUnit.create({
                name: "firstUndoUnit",
                prim: "myPrimText",
                numlist: [100, 200, 300],
                part: part1,
                partlist: [part2, part3, part4, part5, part6],
            });
            FREON.astChanger.changeNamed("before test", () => {
                UndoModel.create({ unit: unit })
            })
        })
        FREON.astChanger.setCurrentUnit(unit)
    });

    it("create model", () => {
        expect(unit).not.toBeNull();
        // console.log(writer.writeToString(unit));
        const myStack: FreDelta[] = getUndoStackPerUnit(manager);
        // console.log("length of undo stack: " + myStack.length + " => [[\n\t" + myStack.map(d => d.toString() + "\n\t").join("") + "]]");
        expect(myStack.length).toBe(1);
    });

    it("change, undo, redo, undo on prim", () => {
        // change the value of 'prim'
        FREON.astChanger.change( () => {
            unit.prim = "nieuwe_waarde";
        })

        // get the stack after the change, before the result will be null/undefined!!
        const undoStack: FreDelta[] = getUndoStackPerUnit(manager, unit);
        expect(undoStack).not.toBeNull();
        expect(undoStack).not.toBeUndefined();
        expect(undoStack.length).toBe(1);
        expect(unit.prim).toBe("nieuwe_waarde");
        // console.log("length of undo stack: " + undoStack.length + " => [[" + undoStack.map(d => d.toString() + "\n\t").join("") + "]]");

        // undo the change
        manager.executeUndo(unit);
        const redoStack: FreDelta[] = getRedoStackPerUnit(manager, unit);
        expect(redoStack.length).toBe(1);
        expect(undoStack.length).toBe(0);
        expect(unit.prim).toBe("myPrimText");
        // console.log("length of redo stack: " + redoStack.length + " => [[" + redoStack.map(d => d.toString()).join(", ") + "]]");

        // redo the change
        manager.executeRedo(unit);
        expect(unit.prim).toBe("nieuwe_waarde");
    });

    it("change, undo, redo, undo on part", () => {
        // change the value of 'part'
        const oldPartId = unit.part.freId(); // remember the id of the old value
        const newPart = UndoPart.create({ name: "part42" });
        FREON.astChanger.change( () => {
            unit.part = newPart;
        })

        const undoStack: FreDelta[] = getUndoStackPerUnit(manager, unit);
        expect(undoStack).not.toBeNull();
        expect(undoStack).not.toBeUndefined();
        // console.log("length of undo stack: " + undoStack.length + " => [[" + undoStack.map(d => d.toString()).join(", ") + "]]");
        expect(undoStack.length).toBe(1);
        expect(unit.part).toBe(newPart);

        // undo the change
        manager.executeUndo(unit);
        expect(undoStack.length).toBe(0);
        const redoStack: FreDelta[] = getRedoStackPerUnit(manager, unit);
        expect(redoStack.length).toBe(1);
        expect(unit.part.freId()).toBe(oldPartId);

        // redo the change
        manager.executeRedo(unit);
        expect(unit.part).toBe(newPart);
    });

    it("change, undo, redo, undo on an element in a list of primitives", () => {
        expect(unit.numlist.length).toBe(3);

        // change one of the values in 'numlist'
        const oldValue = unit.numlist[0];
        FREON.astChanger.change( () => {
            unit.numlist[0] = 24;
        })
        const undoStack: FreDelta[] = getUndoStackPerUnit(manager, unit);
        expect(undoStack.length).toBe(1);
        expect(unit.numlist[0]).toBe(24);

        // undo the change
        manager.executeUndo(unit);
        expect(undoStack.length).toBe(0);
        const redoStack: FreDelta[] = getRedoStackPerUnit(manager, unit);
        expect(redoStack.length).toBe(1);
        expect(unit.numlist[0]).toBe(oldValue);

        // redo the change
        manager.executeRedo(unit);
        expect(unit.numlist[0]).toBe(24);
    });

    it("change, undo, redo, undo on multiple elements in a list of primitives", () => {
        // change the value of 'numlist'
        expect(unit.numlist.length).toBe(3);
        const oldValue1 = unit.numlist[0];
        const oldValue2 = unit.numlist[1];
        const oldValue3 = unit.numlist[2];
        FREON.astChanger.change( () => {
            unit.numlist.splice(1, 2);
        })
        const undoStack: FreDelta[] = getUndoStackPerUnit(manager, unit);
        expect(undoStack.length).toBe(1);
        expect(unit.numlist.length).toBe(1);

        // undo the change
        manager.executeUndo(unit);
        expect(undoStack.length).toBe(0);
        const redoStack: FreDelta[] = getRedoStackPerUnit(manager, unit);
        expect(redoStack.length).toBe(1);
        expect(unit.numlist.length).toBe(3);
        expect(unit.numlist[0]).toBe(oldValue1);
        expect(unit.numlist[1]).toBe(oldValue2);
        expect(unit.numlist[2]).toBe(oldValue3);

        // redo the change
        manager.executeRedo(unit);
        expect(undoStack.length).toBe(1);
        expect(unit.numlist.length).toBe(1);
    });

    it("change, undo, redo, undo on an element in a list of parts", () => {
        expect(unit.partlist.length).toBe(5);

        // change the value of 'partlist'
        const oldValue = unit.partlist[2];
        const newValue = new UndoPart("part90");
        FREON.astChanger.change( () => {
            unit.partlist[2] = newValue;
        })
        const undoStack: FreDelta[] = getUndoStackPerUnit(manager, unit);
        expect(undoStack.length).toBe(1);
        expect(unit.partlist[2]).toBe(newValue);

        // undo the change
        manager.executeUndo(unit);
        expect(undoStack.length).toBe(0);
        const redoStack: FreDelta[] = getRedoStackPerUnit(manager, unit);
        expect(redoStack.length).toBe(1);
        expect(unit.partlist[2]).toBe(oldValue);

        // redo the change
        manager.executeRedo(unit);
        expect(unit.partlist[2]).toBe(newValue);
    });

    it("change, undo, redo, undo on multiple elements in a list of parts", () => {
        // change the value of 'partlist'
        // console.log(unit.partlist.map(p => p.name));
        expect(unit.partlist.length).toBe(5);
        expect(unit.freOwner()).not.toBeNull();
        expect(unit.freOwner()).not.toBeUndefined();
        const oldValue1 = unit.partlist[0];
        const oldValue2 = unit.partlist[1];
        const oldValue3 = unit.partlist[2];
        FREON.astChanger.change( () => {
            unit.partlist.splice(1, 2);
        })
        const undoStack: FreDelta[] = getUndoStackPerUnit(manager, unit);
        expect(undoStack.length).toBe(1);
        expect(unit.partlist.length).toBe(3);

        // undo the change
        // console.log("length of undo stack: " + undoStack.length + " => [[" + undoStack.map(d => d.toString()).join(", ") + "]]");
        manager.executeUndo(unit);
        expect(undoStack.length).toBe(0);
        const redoStack: FreDelta[] = getRedoStackPerUnit(manager, unit);
        expect(redoStack.length).toBe(1);
        expect(unit.partlist.length).toBe(5);
        expect(unit.partlist[0]).toBe(oldValue1);
        expect(unit.partlist[1]).toBe(oldValue2);
        expect(unit.partlist[2]).toBe(oldValue3);

        // redo the change
        manager.executeRedo(unit);
        expect(undoStack.length).toBe(1);
        expect(unit.partlist.length).toBe(3);
    });

    it("transaction: change, undo, redo, undo on multiple elements in a list of parts", () => {
        // make this a transaction

        const oldValue1 = unit.partlist[0];
        const oldValue2 = unit.partlist[1];
        const oldValue3 = unit.partlist[2];

        FREON.astChanger.change( () => {
            // change the value of 'prim'
            unit.prim = "nieuwe_waarde";
            // change the value of 'part'
            // const oldPartId = unit.part.freId(); // remember the id of the old value
            unit.part = UndoPart.create({ name: "part42" });

            // change the value of 'partlist'
            expect(unit.partlist.length).toBe(5);
            expect(unit.freOwner()).not.toBeNull();
            expect(unit.freOwner()).not.toBeUndefined();
            unit.partlist.splice(1, 2);
            expect(unit.partlist.length).toBe(3);
        })
        // manager.endTransaction(unit);

        // check the stack
        const undoStack: FreDelta[] = getUndoStackPerUnit(manager, unit);
        expect(undoStack.length).toBe(1);
        const delta = undoStack[0];
        expect(delta instanceof FreTransactionDelta).toBe(true);
        if (delta instanceof FreTransactionDelta) {
            // tslint:disable-next-line:max-line-length
            // console.log("length of internal stack: " + delta.internalDeltas.length + " => [[" + delta.internalDeltas.map(d => d.toString() + "\n\t").join("") + "]]");
            expect(delta.internalDeltas.length).toBe(3);
        }

        // undo the change
        // console.log("length of undo stack: " + undoStack.length + " => [[" + undoStack.map(d => d.toString()).join(", ") + "]]");
        manager.executeUndo(unit);
        expect(undoStack.length).toBe(0);
        const redoStack: FreDelta[] = getRedoStackPerUnit(manager, unit);
        expect(redoStack.length).toBe(1);
        expect(unit.partlist.length).toBe(5);
        expect(unit.partlist[0]).toBe(oldValue1);
        expect(unit.partlist[1]).toBe(oldValue2);
        expect(unit.partlist[2]).toBe(oldValue3);

        // redo the change
        manager.executeRedo(unit);
        expect(undoStack.length).toBe(1);
        expect(unit.partlist.length).toBe(3);
    });

    it("clearRedo drops the unit's redo entries and keeps its undo history", () => {
        // two changes, the second undone (e.g. rolled back by the application), so it waits on the redo stack
        FREON.astChanger.change(() => {
            unit.prim = "first";
        });
        FREON.astChanger.change(() => {
            unit.prim = "rolled back";
        });
        manager.executeUndo(unit);
        const undoStack: FreDelta[] = getUndoStackPerUnit(manager, unit);
        const redoStack: FreDelta[] = getRedoStackPerUnit(manager, unit);
        expect(redoStack.length).toBe(1);

        manager.clearRedo(unit);

        // nothing to redo: the rolled-back change can't come back
        expect(getRedoStackPerUnit(manager, unit).length).toBe(0);
        expect(manager.nextRedoAsText(unit)).toBe("nothing left to redo");
        expect(manager.executeRedo(unit)).toBeUndefined();
        expect(unit.prim).toBe("first");
        // the earlier change can still be undone
        expect(undoStack.length).toBe(1);
        manager.executeUndo(unit);
        expect(unit.prim).toBe("myPrimText");
    });

    it("a new change after an undo clears the redo stack, so Redo can't overwrite it", () => {
        FREON.astChanger.change(() => {
            unit.prim = "A";
        });
        manager.executeUndo(unit);
        expect(getRedoStackPerUnit(manager, unit).length).toBe(1);

        // a new edit: the undone change can no longer be redone
        FREON.astChanger.change(() => {
            unit.prim = "B";
        });
        expect(getRedoStackPerUnit(manager, unit).length).toBe(0);
        expect(manager.executeRedo(unit)).toBeUndefined();
        expect(unit.prim).toBe("B");
    });

    it("a redo keeps the other entries on the redo stack", () => {
        FREON.astChanger.change(() => {
            unit.prim = "A";
        });
        FREON.astChanger.change(() => {
            unit.prim = "B";
        });
        manager.executeUndo(unit);
        manager.executeUndo(unit);
        expect(unit.prim).toBe("myPrimText");
        expect(getRedoStackPerUnit(manager, unit).length).toBe(2);

        manager.executeRedo(unit);
        expect(unit.prim).toBe("A");
        expect(getRedoStackPerUnit(manager, unit).length).toBe(1);
        manager.executeRedo(unit);
        expect(unit.prim).toBe("B");
    });

});
