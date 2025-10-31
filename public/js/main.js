if (typeof window !== 'undefined' && typeof window.getCsrfToken !== 'function') {
  window.getCsrfToken = function getCsrfToken() {
    if (typeof window.csrfToken === 'string') {
      return window.csrfToken;
    }
    const meta = document.querySelector('meta[name="csrf-token"]');
    return meta ? meta.getAttribute('content') || '' : '';
  };
}

const selectors = {
  mobileMenuToggles: '[data-mobile-menu-toggle]',
  mobileMenuClose: '[data-mobile-menu-close]',
  mobileMenuPanel: '#mobile-navigation-panel',
  mobileMenuBackdrop: '#mobile-navigation-backdrop',
  stickyActions: '[data-sticky-actions]',
};

const trapFocus = (container) => {
  if (!container) return () => {};
  const focusableSelectors = [
    'a[href]',
    'button:not([disabled])',
    'textarea',
    'input[type="text"]',
    'input[type="search"]',
    'input[type="radio"]',
    'input[type="checkbox"]',
    'select',
  ];
  const getFocusable = () =>
    Array.from(container.querySelectorAll(focusableSelectors.join(','))).filter(
      (el) => !el.hasAttribute('disabled') && !el.getAttribute('aria-hidden'),
    );

  const handleKeydown = (event) => {
    if (event.key !== 'Tab') return;
    const focusable = getFocusable();
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  container.addEventListener('keydown', handleKeydown);
  return () => container.removeEventListener('keydown', handleKeydown);
};

const initMobileNavigation = () => {
  const toggles = document.querySelectorAll(selectors.mobileMenuToggles);
  const closeButtons = document.querySelectorAll(selectors.mobileMenuClose);
  const panel = document.querySelector(selectors.mobileMenuPanel);
  const backdrop = document.querySelector(selectors.mobileMenuBackdrop);
  if (!panel || !backdrop || toggles.length === 0) return;

  let releaseFocus = () => {};

  const openMenu = () => {
    panel.classList.remove('translate-x-full');
    panel.classList.add('translate-x-0');
    backdrop.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
    document.dispatchEvent(new CustomEvent('mobile-nav-open'));
    releaseFocus = trapFocus(panel);
    const firstInteractive = panel.querySelector('a, button, input');
    if (firstInteractive) {
      setTimeout(() => firstInteractive.focus(), 100);
    }
  };

  const closeMenu = () => {
    panel.classList.add('translate-x-full');
    panel.classList.remove('translate-x-0');
    backdrop.classList.add('hidden');
    document.body.classList.remove('overflow-hidden');
    document.dispatchEvent(new CustomEvent('mobile-nav-close'));
    releaseFocus();
  };

  toggles.forEach((toggle) => toggle.addEventListener('click', openMenu));
  closeButtons.forEach((btn) => btn.addEventListener('click', closeMenu));
  backdrop.addEventListener('click', closeMenu);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !panel.classList.contains('translate-x-full')) {
      closeMenu();
    }
  });
};

const initStickyActions = () => {
  const stickyBlocks = document.querySelectorAll(selectors.stickyActions);
  if (stickyBlocks.length === 0) return;

  const updateOffsets = () => {
    stickyBlocks.forEach((block) => {
      const height = block.offsetHeight;
      block.style.setProperty('--sticky-actions-height', `${height}px`);
    });
  };

  updateOffsets();
  window.addEventListener('resize', updateOffsets);
};

document.addEventListener('DOMContentLoaded', () => {
  initMobileNavigation();
  initStickyActions();
});
