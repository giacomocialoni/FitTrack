import { describe, expect, it, vi } from "vitest";
import { swipeHandlers, swipeStep } from "./swipe";

function pointer(x: number, y: number, extra: Partial<PointerEvent> = {}): PointerEvent {
  return { pointerId: 1, pointerType: "touch", button: 0, clientX: x, clientY: y, ...extra } as PointerEvent;
}

function click(detail = 1) {
  const event = { detail, preventDefault: vi.fn(), stopPropagation: vi.fn() };
  return { event: event as unknown as MouseEvent, stopped: () => event.stopPropagation.mock.calls.length > 0 };
}

describe("swipe orizzontale", () => {
  it("verso sinistra va avanti, verso destra torna indietro", () => {
    expect(swipeStep(-60, 5)).toBe(1);
    expect(swipeStep(60, -5)).toBe(-1);
  });

  it("non vale se è corto o se è soprattutto verticale", () => {
    expect(swipeStep(-47, 0)).toBeNull();
    expect(swipeStep(-60, 50)).toBeNull();
    expect(swipeStep(0, 200)).toBeNull();
  });

  it("il tocco che chiude uno swipe non preme ciò che c'è sotto, quello dopo sì", () => {
    const steps: number[] = [];
    const handlers = swipeHandlers((step) => steps.push(step));
    handlers.onpointerdown(pointer(200, 100));
    handlers.onpointerup(pointer(100, 104));
    expect(steps).toEqual([1]);

    const closing = click();
    handlers.onclickcapture(closing.event);
    expect(closing.stopped()).toBe(true);

    handlers.onpointerdown(pointer(100, 100));
    handlers.onpointerup(pointer(101, 100));
    const tap = click();
    handlers.onclickcapture(tap.event);
    expect(tap.stopped()).toBe(false);
    expect(steps).toEqual([1]);
  });

  it("ignora il tasto destro, un altro dito e un gesto annullato", () => {
    const onswipe = vi.fn();
    const handlers = swipeHandlers(onswipe);
    handlers.onpointerdown(pointer(200, 100, { pointerType: "mouse", button: 2 }));
    handlers.onpointerup(pointer(100, 100, { pointerType: "mouse", button: 2 }));
    handlers.onpointerdown(pointer(200, 100));
    handlers.onpointerup(pointer(100, 100, { pointerId: 2 }));
    handlers.onpointercancel();
    handlers.onpointerup(pointer(100, 100));
    expect(onswipe).not.toHaveBeenCalled();
  });

  it("dalla tastiera si preme anche subito dopo uno swipe", () => {
    const handlers = swipeHandlers(() => {});
    handlers.onpointerdown(pointer(200, 100));
    handlers.onpointerup(pointer(100, 100));
    const enter = click(0);
    handlers.onclickcapture(enter.event);
    expect(enter.stopped()).toBe(false);
  });
});
