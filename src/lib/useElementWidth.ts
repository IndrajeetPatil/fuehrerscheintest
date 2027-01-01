// Tracks an element's rendered width.
import { useState } from "react";
import type { RefCallback } from "react";

const INITIAL_WIDTH = 720;

/**
 * Observes the width of the element the returned ref is attached to.
 * @returns A ref callback to attach and the current width in px.
 */
function useElementWidth(): [RefCallback<Element>, number] {
  const [width, setWidth] = useState(INITIAL_WIDTH);
  const observe = (element: Element) => {
    const observer = new ResizeObserver(([entry]) => {
      if (entry !== undefined) {
        setWidth(Math.round(entry.contentRect.width));
      }
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  };
  return [observe, width];
}

export { useElementWidth };
