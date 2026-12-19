import "@testing-library/jest-dom/vitest";
import React from "react";
import { vi } from "vitest";

// jsdom has no layout, so give Recharts' ResponsiveContainer a fixed size.
vi.mock("recharts", async (orig) => {
  const mod = await orig();
  return {
    ...mod,
    ResponsiveContainer: ({ children }) => React.cloneElement(React.Children.only(children), { width: 600, height: 300 }),
  };
});
window.scrollTo = () => {};
window.HTMLElement.prototype.scrollIntoView = () => {};

// jsdom lacks IntersectionObserver / ResizeObserver (real browsers have both).
class IO { constructor(cb) { this.cb = cb; } observe(el) { this.cb([{ isIntersecting: true, target: el }]); } unobserve() {} disconnect() {} }
window.IntersectionObserver = globalThis.IntersectionObserver = IO;
class RO { observe() {} unobserve() {} disconnect() {} }
window.ResizeObserver = globalThis.ResizeObserver = RO;
