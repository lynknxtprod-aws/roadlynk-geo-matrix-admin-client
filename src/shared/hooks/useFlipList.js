import { useLayoutEffect, useRef } from "react";

const MOVE_MS = 420;
const ENTER_MS = 260;
const EASING = "cubic-bezier(0.22, 1, 0.36, 1)";

/** The translate an element is currently drawn at (from a running animation), as { x, y }. */
function currentOffset(element) {
  const transform = getComputedStyle(element).transform;
  if (!transform || transform === "none") return { x: 0, y: 0 };
  const matrix = new DOMMatrixReadOnly(transform);
  return { x: matrix.m41, y: matrix.m42 };
}

/**
 * Animates the children of a list when they change order (FLIP: First, Last, Invert, Play).
 * Put the returned ref on the list container and `data-flip-key={key}` on every item.
 *
 * A card moving up and a card moving down glide past each other to their new slots instead of
 * jumping. Updates arriving mid-animation continue from where each card is drawn right now, so
 * rapid live reorders never snap. New items fade in. Honours "reduce motion".
 */
export function useFlipList(orderKey) {
  const containerRef = useRef(null);
  // Layout position (without any animation offset) of each item after the last render.
  const positionsRef = useRef(new Map());

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const previous = positionsRef.current;
    const next = new Map();
    // Measured against the list, so scrolling the page between updates moves nothing.
    const origin = container.getBoundingClientRect();

    for (const element of container.querySelectorAll(":scope > [data-flip-key]")) {
      const key = element.dataset.flipKey;
      const offset = currentOffset(element);
      const rect = element.getBoundingClientRect();
      // Where it is laid out now, ignoring the in-flight animation.
      const layout = {
        x: rect.left - origin.left - offset.x,
        y: rect.top - origin.top - offset.y,
      };
      next.set(key, layout);
      if (reduceMotion) continue;

      const before = previous.get(key);
      if (!before) {
        if (previous.size) {
          element.animate(
            [
              { opacity: 0, transform: "scale(0.98)" },
              { opacity: 1, transform: "scale(1)" },
            ],
            { duration: ENTER_MS, easing: "ease-out" },
          );
        }
        continue;
      }

      // Where it is drawn now = its previous layout slot plus the in-flight offset.
      const dx = before.x + offset.x - layout.x;
      const dy = before.y + offset.y - layout.y;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;

      element.getAnimations().forEach((animation) => animation.cancel());
      // The card that moves the furthest draws on top while they cross.
      element.style.zIndex = String(Math.round(Math.abs(dy)));
      element.style.position ||= "relative";
      const animation = element.animate(
        [
          { transform: `translate(${dx}px, ${dy}px)` },
          { transform: "translate(0, 0)" },
        ],
        { duration: MOVE_MS, easing: EASING },
      );
      animation.onfinish = () => {
        element.style.zIndex = "";
      };
    }

    positionsRef.current = next;
  }, [orderKey]);

  return containerRef;
}
