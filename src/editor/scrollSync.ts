/**
 * Proportional bidirectional scroll synchronization between editor and preview panes.
 * Uses a short lock window to prevent recursive scroll event ping-pong.
 */
export function attachScrollSync(
  leftEl: HTMLElement,
  rightEl: HTMLElement,
  isEnabled: () => boolean
): () => void {
  let activeSource: "left" | "right" | null = null;
  let releaseTimer: number | null = null;

  const scheduleRelease = () => {
    if (releaseTimer !== null) window.clearTimeout(releaseTimer);
    releaseTimer = window.setTimeout(() => {
      activeSource = null;
      releaseTimer = null;
    }, 80);
  };

  const sync = (from: HTMLElement, to: HTMLElement, source: "left" | "right") => {
    if (!isEnabled()) return;
    if (activeSource && activeSource !== source) return;
    activeSource = source;

    const fromMax = from.scrollHeight - from.clientHeight;
    const toMax = to.scrollHeight - to.clientHeight;
    if (fromMax > 0 && toMax > 0) {
      const ratio = from.scrollTop / fromMax;
      to.scrollTop = Math.round(ratio * toMax);
    }
    scheduleRelease();
  };

  const onLeftScroll = () => sync(leftEl, rightEl, "left");
  const onRightScroll = () => sync(rightEl, leftEl, "right");

  leftEl.addEventListener("scroll", onLeftScroll, { passive: true });
  rightEl.addEventListener("scroll", onRightScroll, { passive: true });

  return () => {
    if (releaseTimer !== null) window.clearTimeout(releaseTimer);
    leftEl.removeEventListener("scroll", onLeftScroll);
    rightEl.removeEventListener("scroll", onRightScroll);
  };
}
