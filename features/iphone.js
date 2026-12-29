'use strict';
/* Things only iPhones and iPads need. Does nothing on other phones, apart from isInstalled(). */
const isInstalled = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
if (IOS) {
  // Safari has no install button, so say how. Pins saved in Safari don't carry over to the Home Screen app, so say it early.
  if (!isInstalled()) {
    const steps = () => panel({ short: false }, el('h2', { textContent: 'Add this app to your Home Screen' }),
      el('ol', { className: 'steps' }, el('li', { textContent: 'In Safari, tap the Share button (a square with an arrow). If you don’t see it, tap the three dots first.' }), el('li', { textContent: 'Tap Add to Home Screen. You may need to scroll down or tap View More.' }), el('li', { textContent: 'Leave Open as Web App on if it’s there, and tap Add.' }), el('li', { textContent: 'From now on, open Land & Lake from its icon.' })),
      el('p', { className: 'mute', textContent: 'Do this before saving anything. Pins, trails and offline maps saved here in Safari don’t move to the Home Screen app, and Safari can clear them if you don’t visit for a week.' }),
      el('div', { className: 'btns' }, btn('Got it', shut, 'go')));
    App.tool({ id: 'bInstall', label: 'Add to Home', title: 'Add this app to your Home Screen', order: 5, icon: '<path d="M12 15V3M8 6.500 12 2.500l4 4M7 10H5v11h14V10h-2"/>', run: steps });
    if (!pref('iphone', {}).told) App.on('ready', () => { keep('iphone', { told: true }); if ($('sheet').hidden) steps(); });
  }

  // The keyboard covers the bottom of the page instead of shrinking it, so lift the sheet above it.
  const vv = window.visualViewport, lift = () => { const kb = Math.round(innerHeight - vv.height - vv.offsetTop), up = Math.abs(vv.scale - 1) < 0.02 && kb > 80, was = document.body.classList.contains('typing');
    document.body.classList.toggle('typing', up); if (!up) return; document.body.style.setProperty('--kb', kb + 'px'); document.body.style.setProperty('--room', Math.round(vv.height) + 'px');
    if (!was) requestAnimationFrame(() => { const f = document.activeElement; if ($('sheet').contains(f)) f.scrollIntoView({ block: 'nearest' }); }); };
  vv?.addEventListener('resize', lift); vv?.addEventListener('scroll', lift);

  // Pinching a button would zoom the whole app and leave it stuck that way. Text in the sheet can still be enlarged.
  document.addEventListener('gesturestart', e => { if (!e.target.closest?.('.sheet')) e.preventDefault(); });
}
