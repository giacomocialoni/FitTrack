import { describe, expect, it } from "vitest";
import { createSheetStack } from "./sheet-stack.svelte";

// La pila confronta solo l'identità: bastano oggetti qualsiasi al posto dei <dialog>.
const sheet = () => ({}) as HTMLElement;

describe("pila dei fogli aperti", () => {
  it("tiene in cima l'ultimo foglio aperto", () => {
    const stack = createSheetStack();
    const first = sheet();
    const second = sheet();
    expect(stack.top).toBeNull();
    stack.push(first);
    stack.push(second);
    expect(stack.top).toBe(second);
  });

  it("chiudendo il foglio in cima torna quello sotto", () => {
    const stack = createSheetStack();
    const first = sheet();
    const second = sheet();
    stack.push(first);
    stack.push(second);
    stack.remove(second);
    expect(stack.top).toBe(first);
    stack.remove(first);
    expect(stack.top).toBeNull();
  });

  it("un foglio sotto può chiudersi senza cambiare quello in cima", () => {
    const stack = createSheetStack();
    const first = sheet();
    const second = sheet();
    stack.push(first);
    stack.push(second);
    stack.remove(first);
    expect(stack.top).toBe(second);
  });

  it("riaprire un foglio lo porta in cima, una volta sola", () => {
    const stack = createSheetStack();
    const first = sheet();
    const second = sheet();
    stack.push(first);
    stack.push(second);
    stack.push(first);
    expect(stack.top).toBe(first);
    stack.remove(first);
    expect(stack.top).toBe(second);
    stack.remove(first);
    expect(stack.top).toBe(second);
  });
});
