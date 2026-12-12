const mobileMenuMedia = matchMedia('(max-width: 760px)');
const mobileSidebar = document.querySelector('#app-sidebar');
const mobileMenuToggle = document.querySelector('#mobile-menu-toggle');
const mobileMenuClose = document.querySelector('#mobile-menu-close');
const mobileMenuBackdrop = document.querySelector('#mobile-menu-backdrop');

function setMobileMenu(open, restoreFocus = false) {
  const visible = mobileMenuMedia.matches && open;
  document.body.classList.toggle('mobile-menu-open', visible);
  mobileMenuToggle.setAttribute('aria-expanded', String(visible));
  mobileMenuBackdrop.hidden = !visible;
  mobileSidebar.inert = mobileMenuMedia.matches && !visible;
  if (visible) mobileMenuClose.focus();
  else if (restoreFocus && mobileMenuMedia.matches) mobileMenuToggle.focus();
}

mobileMenuToggle.addEventListener('click', () => setMobileMenu(mobileMenuBackdrop.hidden, true));
mobileMenuClose.addEventListener('click', () => setMobileMenu(false, true));
mobileMenuBackdrop.addEventListener('click', () => setMobileMenu(false, true));
mobileMenuMedia.addEventListener('change', () => setMobileMenu(false));
mobileSidebar.addEventListener('click', event => {
  if (mobileMenuBackdrop.hidden) return;
  if (event.target.closest('button, .profile')) setMobileMenu(false, true);
});
document.addEventListener('keydown', event => {
  if (mobileMenuBackdrop.hidden) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    setMobileMenu(false, true);
  }
  if (event.key !== 'Tab') return;
  const controls = [...mobileSidebar.querySelectorAll('a[href], button, select, [tabindex="0"]')]
    .filter(control => !control.disabled && control.getClientRects().length);
  if (!controls.length) return;
  const first = controls[0];
  const last = controls.at(-1);
  if (!mobileSidebar.contains(document.activeElement) || document.activeElement === (event.shiftKey ? first : last)) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  }
});
setMobileMenu(false);
