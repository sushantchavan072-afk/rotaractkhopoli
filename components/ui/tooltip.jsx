'use client';

import { useEffect, useState } from 'react';

/**
 * Hover hints in the right-click menu's style instead of the browser's plain ones. Works on every element with
 * a `title`: while the pointer rests on it, its title moves aside (so the browser's own hint doesn't show too)
 * and comes back when the pointer leaves. Mouse and trackpad only, like the browser's hints.
 */
export default function Tooltips() {
  const [tip, setTip] = useState(null); // { text, x, y, below }
  useEffect(() => {
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
    let el = null;
    let timer = 0;
    const hide = () => {
      window.clearTimeout(timer);
      if (el?.dataset.tip !== undefined) { el.setAttribute('title', el.dataset.tip); delete el.dataset.tip; }
      el = null;
      setTip(null);
    };
    const onOver = (e) => {
      if (!fine.matches) return;
      const t = e.target instanceof Element ? e.target.closest('[title]') : null;
      if (!t || t === el || !t.getAttribute('title')) return;
      hide();
      el = t;
      el.dataset.tip = el.getAttribute('title');
      el.removeAttribute('title');
      timer = window.setTimeout(() => {
        const r = el.getBoundingClientRect();
        const below = r.bottom + 40 < window.innerHeight;
        setTip({ text: el.dataset.tip, x: Math.min(Math.max(r.left + r.width / 2, 90), window.innerWidth - 90), y: below ? r.bottom + 8 : r.top - 8, below });
      }, 350);
    };
    const onOut = (e) => { if (el && !el.contains(e.relatedTarget)) hide(); };
    document.addEventListener('pointerover', onOver);
    document.addEventListener('pointerout', onOut);
    document.addEventListener('pointerdown', hide, true);
    window.addEventListener('scroll', hide, true);
    return () => {
      hide();
      document.removeEventListener('pointerover', onOver);
      document.removeEventListener('pointerout', onOut);
      document.removeEventListener('pointerdown', hide, true);
      window.removeEventListener('scroll', hide, true);
    };
  }, []);
  if (!tip) return null;
  return <div className={`tip${tip.below ? '' : ' is-above'}`} role="tooltip" style={{ left: tip.x, top: tip.y }}>{tip.text}</div>;
}
