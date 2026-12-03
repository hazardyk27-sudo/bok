// Fit the playing surface to the actual visual viewport, not a guessed header height.
// Only the felt contents shrink when necessary; the controls stay full size.
export function fitBlackjackViewport(app: HTMLElement): void {
  const root = app.querySelector<HTMLElement>(".bj-root");
  const felt = root?.querySelector<HTMLElement>(".bj-felt");
  const content = felt?.querySelector<HTMLElement>(".bj-fit-content");
  if (!root || !felt || !content) return;
  const viewport = Math.min(window.innerHeight, window.visualViewport?.height ?? window.innerHeight);
  const top = root.getBoundingClientRect().top + window.scrollY;
  root.style.setProperty("--bj-viewport-height", Math.max(1, Math.floor(viewport - top)) + "px");
  content.style.zoom = "1";
  content.style.height = "auto";
  const style = getComputedStyle(felt);
  const available = Math.max(1, felt.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom));
  // Force a natural layout first. Reflow at a smaller zoom may also eliminate wrapped cards.
  let zoom = 1;
  for (let i = 0; i < 6; i++) {
    const height = content.getBoundingClientRect().height;
    if (height <= available + .25) break;
    zoom *= Math.max(.1, (available - 1) / height);
    content.style.zoom = String(zoom);
  }
  content.style.height = Math.max(1, Math.floor((available - .5) / zoom)) + "px";
  root.dataset.fitScale = zoom.toFixed(3);
}
export function observeBlackjackViewport(app: HTMLElement): () => void {
  let frame = 0;
  let header: Element | null = null;
  const observer = new ResizeObserver(schedule);
  function schedule() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const next = document.querySelector(".fy-blackjack-header");
      if (next !== header) {
        if (header) observer.unobserve(header);
        header = next;
        if (header) observer.observe(header);
      }
      fitBlackjackViewport(app);
    });
  }
  const mutation = new MutationObserver(schedule);
  mutation.observe(app.parentElement ?? app, {childList:true});
  window.addEventListener("resize", schedule);
  window.visualViewport?.addEventListener("resize", schedule);
  schedule();
  return () => {
    mutation.disconnect(); observer.disconnect(); cancelAnimationFrame(frame);
    window.removeEventListener("resize",schedule);
    window.visualViewport?.removeEventListener("resize",schedule);
  };
}
