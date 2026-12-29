/**
 * Zero-lag proportional bidirectional scroll synchronization between editor and preview panes.
 * Suppresses only synthetic scroll echo events whose scrollTop matches the just-written value.
 */
export function attachScrollSync(
  leftEl: HTMLElement,
  rightEl: HTMLElement,
  isEnabled: () => boolean
): () => void {
  let rafId: number | null = null;
  let pendingSync: (() => void) | null = null;

  let lastSyncedLeftTop: number | null = null;
  let ignoreLeftUntil = 0;

  let lastSyncedRightTop: number | null = null;
  let ignoreRightUntil = 0;

  const flushSync = () => {
    rafId = null;
    const fn = pendingSync;
    pendingSync = null;
    fn?.();
  };

  const scheduleSync = (fn: () => void) => {
    pendingSync = fn;
    if (rafId === null) {
      rafId = window.requestAnimationFrame(flushSync);
    }
  };

  const computeTargetTop = (from: HTMLElement, to: HTMLElement): number | null => {
    const fromMax = from.scrollHeight - from.clientHeight;
    const toMax = to.scrollHeight - to.clientHeight;
    if (fromMax <= 0 || toMax <= 0) return null;
    const ratio = Math.min(1, Math.max(0, from.scrollTop / fromMax));
    return Math.round(ratio * toMax);
  };

  const onLeftScroll = () => {
    if (!isEnabled()) return;
    const now = performance.now();
    if (
      lastSyncedLeftTop !== null &&
      now < ignoreLeftUntil &&
      Math.abs(leftEl.scrollTop - lastSyncedLeftTop) <= 2
    ) {
      return;
    }
    lastSyncedLeftTop = null;

    scheduleSync(() => {
      const targetTop = computeTargetTop(leftEl, rightEl);
      if (targetTop === null || Math.abs(rightEl.scrollTop - targetTop) < 1) return;
      lastSyncedRightTop = targetTop;
      ignoreRightUntil = performance.now() + 80;
      rightEl.scrollTop = targetTop;
    });
  };

  const onRightScroll = () => {
    if (!isEnabled()) return;
    const now = performance.now();
    if (
      lastSyncedRightTop !== null &&
      now < ignoreRightUntil &&
      Math.abs(rightEl.scrollTop - lastSyncedRightTop) <= 2
    ) {
      return;
    }
    lastSyncedRightTop = null;

    scheduleSync(() => {
      const targetTop = computeTargetTop(rightEl, leftEl);
      if (targetTop === null || Math.abs(leftEl.scrollTop - targetTop) < 1) return;
      lastSyncedLeftTop = targetTop;
      ignoreLeftUntil = performance.now() + 80;
      leftEl.scrollTop = targetTop;
    });
  };

  leftEl.addEventListener("scroll", onLeftScroll, { passive: true });
  rightEl.addEventListener("scroll", onRightScroll, { passive: true });

  return () => {
    if (rafId !== null) window.cancelAnimationFrame(rafId);
    leftEl.removeEventListener("scroll", onLeftScroll);
    rightEl.removeEventListener("scroll", onRightScroll);
  };
}
