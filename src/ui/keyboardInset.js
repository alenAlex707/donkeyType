// A phone keyboard covers the page instead of resizing it, so publish its height
// for the styles to lift the race above it.
export function trackKeyboardInset() {
  const viewport = window.visualViewport;
  if (!viewport) return;

  function update() {
    // Pinch zoom also shrinks the visible area, but it is not a keyboard.
    const covered = viewport.scale > 1.05 ? 0 : window.innerHeight - viewport.height - viewport.offsetTop;
    const open = covered > 120;
    document.documentElement.style.setProperty('--keyboard', open ? `${Math.round(covered)}px` : '0px');
    document.body.classList.toggle('keyboard-open', open);
  }

  viewport.addEventListener('resize', update);
  viewport.addEventListener('scroll', update);
  update();
}
