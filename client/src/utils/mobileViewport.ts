/**
 * Mobile Native Viewport & Keyboard Bridge
 * Tracks window.visualViewport so bottom sheets anchor cleanly right above
 * the iOS/Android soft keyboard, scrolls focused inputs into view, and locks
 * background scroll while any modal sheet is open.
 */
let initialized = false;

export function initMobileViewportBridge() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  const docEl = document.documentElement;

  const updateViewportMetrics = () => {
    const vv = window.visualViewport;
    const vvh = vv ? vv.height : window.innerHeight;
    const offsetTop = vv ? vv.offsetTop : 0;
    const kbInset = vv ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop) : 0;
    const isKeyboardOpen = kbInset > 110;

    docEl.style.setProperty('--vvh', `${Math.round(vvh)}px`);
    docEl.style.setProperty('--vv-offset-top', `${Math.round(offsetTop)}px`);
    docEl.style.setProperty('--kb-inset', `${Math.round(kbInset)}px`);
    docEl.setAttribute('data-keyboard-open', isKeyboardOpen ? 'true' : 'false');
  };

  updateViewportMetrics();

  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', updateViewportMetrics);
    window.visualViewport.addEventListener('scroll', updateViewportMetrics);
  }
  window.addEventListener('resize', updateViewportMetrics);

  // Smoothly scroll focused inputs into visible sheet viewport after mobile keyboard opens
  document.addEventListener('focusin', (e) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const tag = target.tagName;
    if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') return;

    const sheet = target.closest('.ios-modal-sheet');
    if (!sheet) return;

    const scrollTarget = () => {
      updateViewportMetrics();
      try {
        target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } catch {}
    };

    setTimeout(scrollTarget, 160);
    setTimeout(scrollTarget, 340);
  });

  // Reset keyboard flag cleanly on blur
  document.addEventListener('focusout', () => {
    setTimeout(updateViewportMetrics, 120);
  });

  // Lock background page scroll whenever a modal backdrop is mounted
  const syncBodyScrollLock = () => {
    const hasOpenModal = Boolean(document.querySelector('.ios-modal-backdrop'));
    if (hasOpenModal) {
      if (!document.body.dataset.prevOverflow) {
        document.body.dataset.prevOverflow = document.body.style.overflow || '';
      }
      document.body.style.overflow = 'hidden';
    } else if ('prevOverflow' in document.body.dataset) {
      document.body.style.overflow = document.body.dataset.prevOverflow || '';
      delete document.body.dataset.prevOverflow;
    }
  };

  const observer = new MutationObserver(syncBodyScrollLock);
  observer.observe(document.body, { childList: true, subtree: true });
}
