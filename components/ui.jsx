'use client';
import React, { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createPortal } from 'react-dom';
import { downloadIcs } from '../lib/calendar';
// Icons: react-icons (Font Awesome 6), the same icon library Kindora uses.
import {
  FaArrowRight as ArrowRight, FaArrowRight as ArrowUpRight, FaChevronDown as ChevronDown, FaBars as Menu,
  FaXmark as X, FaPlus as Plus, FaRegEnvelope as Mail, FaMagnifyingGlass as Search,
  FaRegCalendarPlus as CalendarPlus, FaShareNodes as Share2, FaCheck as Check, FaInstagram as Instagram,
  FaFacebookF as Facebook, FaLinkedinIn as Linkedin, FaYoutube as Youtube, FaHeart as Heart,
  FaChevronLeft as ChevronLeft, FaChevronRight as ChevronRight, FaCalendarDays as CalendarIcon,
} from 'react-icons/fa6';
import RobotIcon from './ui/robot-icon';
import {
  ALL_PAGES, NAV, club, clubEmail, contact, officers, initials, FORM_ENDPOINT, FAMILY_LOGOS,
  formatDateRange, isPast, rotaractYear,
} from '../data/club';

// The lanyard badge is only downloaded when someone opens a member's badge.
const LanyardBadge = dynamic(() => import('@/components/ui/lanyard-badge'), { ssr: false });

const TONES = ['tint-rose', 'tint-sky', 'tint-gold', 'tint-leaf'];

/* ---------------------------------------------------------------- Images */

/**
 * Optimised image (resized + WebP via next/image) with a graceful fallback:
 * if the file is missing, a soft tinted tile with a label is shown instead of a broken image.
 */
export function Photo({ src, alt = '', label, className = '', tone = 0, priority = false, sizes = '(max-width: 700px) 100vw, 50vw' }) {
  const [failed, setFailed] = useState(!src);
  // An image that 404s before hydration never fires onError, so check when the element attaches.
  const ref = useCallback((img) => {
    if (img && img.complete && img.naturalWidth === 0) setFailed(true);
  }, []);
  if (failed) {
    return (
      <div className={`photo-fallback ${TONES[tone % TONES.length]} ${className}`} role="img" aria-label={alt}>
        <span>{label ?? initials(alt || club.shortName)}</span>
      </div>
    );
  }
  return (
    <Image
      ref={ref}
      src={src}
      alt={alt}
      width={1200}
      height={900}
      sizes={sizes}
      priority={priority}
      className={`photo ${className}`}
      onError={() => setFailed(true)}
    />
  );
}

/* ---------------------------------------------------------------- Basics */

export function Btn({ href = '/join', children, kind = 'primary', className = '', icon = true }) {
  const inner = (<>{children}{icon && <span className="btn-arrow" aria-hidden="true"><ArrowRight size={18} /></span>}</>);
  const cls = `btn btn-${kind} ${className}`;
  if (/^(https?:|mailto:|tel:)/.test(href)) {
    const ext = href.startsWith('http');
    return <a href={href} className={cls} target={ext ? '_blank' : undefined} rel={ext ? 'noreferrer' : undefined}>{inner}</a>;
  }
  return <Link href={href} className={cls}>{inner}</Link>;
}

export function Eyebrow({ children }) {
  return <span className="eyebrow"><span className="eyebrow-dot" aria-hidden="true" />{children}</span>;
}

export function Intro({ label, title, description, center = false, as: H = 'h2' }) {
  return (
    <div className={`section-intro ${center ? 'is-center' : ''}`}>
      {label && <Eyebrow>{label}</Eyebrow>}
      <H>{title}</H>
      {description && <p>{description}</p>}
    </div>
  );
}

/** tone: 'plain' | 'cream' | 'rose' */
export function Section({ children, tone = 'plain', id, className = '' }) {
  return <section id={id} className={`section section-${tone} ${className}`}><div className="container">{children}</div></section>;
}

/**
 * Kindora-style page header.
 * layout 'center' (default): eyebrow, title and text centred.
 * layout 'split': eyebrow + title on the left, text + actions on the right.
 * wideImage: a full-width rounded photo under the header (About, Join); wideImageTop keeps its top in view
 *   (for group photos whose faces sit near the top edge).
 * logo: shows a logo card beside the title (District, Rotary pages).
 */
export function PageHero({ eyebrow, title, desc, children, layout = 'center', wideImage, wideImageTop = false, logo, as: H = 'h1' }) {
  return (
    <section className={`page-hero is-${logo ? 'split' : layout}`}>
      <div className="container">
        <div className="page-hero-inner">
          <div className="page-hero-title">
            <Eyebrow>{eyebrow}</Eyebrow>
            <H>{title}</H>
          </div>
          <div className="page-hero-copy">
            {desc && <p>{desc}</p>}
            {children}
          </div>
          {logo && <div className="page-hero-logo"><Image src={logo.src} alt={logo.alt} width={logo.w} height={logo.h} priority sizes="(max-width: 900px) 80vw, 420px" /></div>}
        </div>
        {wideImage && <div className="page-hero-wide"><Photo src={wideImage} alt="" label={title} className={wideImageTop ? 'is-top' : ''} priority sizes="(max-width: 1240px) 100vw, 1240px" /></div>}
      </div>
    </section>
  );
}

/** The official Rotaract Club of Khopoli logo. */
export function Logo() {
  return (
    <Link href="/" className="logo">
      <Image
        src="/images/logos/rotaract-khopoli.png"
        alt={`${club.name}, home`}
        width={867}
        height={296}
        priority
        sizes="200px"
        className="logo-img"
      />
    </Link>
  );
}


/** Continuously scrolling strip of District 3131 family logos (Kindora's partner logo slider). */
export function LogoMarquee({ grey = true, copies = 4 }) {
  const set = (k) => FAMILY_LOGOS.map((l) => {
    const img = <Image src={l.src} alt={k === 0 ? l.alt : ''} width={l.w} height={l.h} sizes="200px" />;
    return <li key={`${k}-${l.src}`} aria-hidden={k > 0 || undefined}>{l.href && k === 0 ? <Link href={l.href}>{img}</Link> : img}</li>;
  });
  return (
    <div className={`marquee ${grey ? 'is-grey' : ''}`}>
      <ul className="marquee-track">{Array.from({ length: copies }, (_, k) => set(k))}</ul>
    </div>
  );
}

/** Hero strip: title plus the scrolling family logos. */
export function FamilyLogos({ title = 'Proudly part of the Rotary family in District 3131' }) {
  return (
    <div className="family-logos">
      <span>{title}</span>
      <LogoMarquee />
    </div>
  );
}

/* ---------------------------------------------------------------- Header / footer */

/**
 * Every new page opens at the top. Next.js only scrolls when the new page's top is off screen, so after
 * scrolling a little the next page would open part-way down with the header over its title. Back/forward
 * keeps the browser's restored position, and links to a #section keep their target.
 */
let historyNav = false;
function useScrollToTopOnPageChange(pathname) {
  const first = useRef(true);
  useEffect(() => {
    const onPop = () => { historyNav = true; };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  useLayoutEffect(() => {
    if (first.current) { first.current = false; return; }
    if (historyNav) { historyNav = false; return; }
    if (window.location.hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname]);
}

/** Soft tints of coral, mint, sun, Rotary blue, Rotaract cranberry, Interact blue and Rotary gold for the menu highlight. */
const GLOW_HUES = ['#ffdccf', '#cdf3da', '#ffeca8', '#d6e2f6', '#fad3e3', '#d1effb', '#fde4b6'];
/** Strong club and Rotary colours the robot icon itself turns when hovered, a different one each time. */
const ROBOT_HUES = ['#d41367', '#17458f', '#00a2e0', '#e8603c', '#1f9d55', '#f2a10f', '#7a3db8'];

export function Header() {
  const pathname = usePathname();
  const isHome = pathname === '/';
  const [open, setOpen] = useState(false);
  const [pagesOpen, setPagesOpen] = useState(false);
  const [pagesByHover, setPagesByHover] = useState(false); // opened by hovering (desktop) rather than a click
  const [stuck, setStuck] = useState(false);
  useScrollToTopOnPageChange(pathname);
  // Close menus whenever the page changes (adjusting state during render, as React recommends).
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) { setLastPath(pathname); setOpen(false); setPagesOpen(false); }
  useEffect(() => {
    const onScroll = () => setStuck(window.scrollY > 120);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    if (!pagesOpen && !open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') { setPagesOpen(false); setOpen(false); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pagesOpen, open]);
  const isCurrent = (href) => (href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`));

  // Desktop: one soft highlight glides to whichever item is hovered or focused, and rests on the
  // current page (or the open "All Pages" button) otherwise.
  // Each time it moves to a new item it takes the next colour from the club and Rotary palette.
  const navRef = useRef(null);
  const glowRef = useRef(null);
  const glowAt = useRef({ el: null, hue: -1 });
  const robotHue = useRef(-1);
  const tintRobot = (e) => {
    robotHue.current = (robotHue.current + 1) % ROBOT_HUES.length;
    e.currentTarget.style.setProperty('--robot', ROBOT_HUES[robotHue.current]);
  };
  const moveGlow = useCallback((el) => {
    const nav = navRef.current;
    const glow = glowRef.current;
    if (!nav || !glow) return;
    if (!el || !window.matchMedia('(min-width: 1041px)').matches) { glow.classList.remove('is-on'); glowAt.current.el = null; return; }
    if (glowAt.current.el !== el) {
      const hue = (glowAt.current.hue + 1) % GLOW_HUES.length;
      glowAt.current = { el, hue };
      glow.style.backgroundColor = GLOW_HUES[hue];
    }
    glow.style.width = `${el.offsetWidth}px`;
    glow.style.transform = `translateX(${el.offsetLeft}px)`;
    glow.classList.add('is-on');
    nav.dataset.glow = '';
  }, []);
  const restGlow = useCallback(() => moveGlow(navRef.current?.querySelector('.pages-toggle.is-open, .nav-pill.is-current')), [moveGlow]);
  useLayoutEffect(() => {
    restGlow();
    const raf = requestAnimationFrame(() => { if (navRef.current) navRef.current.dataset.ready = ''; }); // glide only after the first placement
    return () => cancelAnimationFrame(raf);
  }, [pathname, pagesOpen, restGlow]);
  useEffect(() => {
    const ro = new ResizeObserver(() => restGlow());
    if (navRef.current) ro.observe(navRef.current);
    return () => ro.disconnect();
  }, [restGlow]);
  const onNavPointer = (e) => {
    const item = e.target.closest('.nav-pill, .nav-cta');
    if (!item || !navRef.current?.contains(item)) return;
    // The robot gets no highlight behind it; its icon changes colour instead (see tintRobot).
    if (item.classList.contains('nav-cta') || item.classList.contains('nav-ask')) restGlow(); else moveGlow(item);
  };

  return (
    <header className={`site-header ${isHome ? 'is-overlay' : ''} ${stuck ? 'is-stuck' : ''}`}>
      <a className="skip-link" href="#main">Skip to content</a>
      <div className="container nav-wrap">
        <Logo />
        <div className="header-mobile-actions">
          <button className="menu-toggle" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="main-nav" onClick={() => setOpen(!open)}>
            {open ? <X key="x" size={22} /> : <Menu key="menu" size={22} />}
          </button>
        </div>
        {/* Phone menu: tapping outside it closes it */}
        {open && <button type="button" className="menu-backdrop" tabIndex={-1} aria-hidden="true" onClick={() => setOpen(false)} />}
        <nav
          id="main-nav" ref={navRef} className={`nav ${open ? 'is-open' : ''}`} aria-label="Main"
          onPointerOver={onNavPointer} onPointerLeave={restGlow}
          onFocus={(e) => { const item = e.target.closest('.nav-pill:not(.nav-ask)'); if (item) moveGlow(item); else restGlow(); }} onBlur={restGlow}
        >
          <div
            className="pages-wrap"
            onMouseEnter={() => { if (!pagesOpen && window.matchMedia('(hover: hover) and (min-width: 1041px)').matches) { setPagesByHover(true); setPagesOpen(true); } }}
            onMouseLeave={() => { if (pagesByHover) { setPagesOpen(false); setPagesByHover(false); } }}
          >
            <button type="button" className={`nav-pill pages-toggle ${pagesOpen ? 'is-open' : ''}`} aria-expanded={pagesOpen} aria-controls="pages-menu" onClick={() => { if (pagesOpen && pagesByHover) { setPagesByHover(false); } else { setPagesByHover(false); setPagesOpen(!pagesOpen); } }}>
              All Pages <ChevronDown size={16} aria-hidden="true" />
            </button>
            {pagesOpen && !pagesByHover && <button className="dropdown-backdrop" tabIndex={-1} aria-hidden="true" onClick={() => setPagesOpen(false)} />}
            {pagesOpen && (
              <div className="pages-menu" id="pages-menu">
                {ALL_PAGES.map(([label, href]) => (
                  <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined}>{label}</Link>
                ))}
              </div>
            )}
          </div>
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className={`nav-pill ${isCurrent(item.href) ? 'is-current' : ''}`} aria-current={isCurrent(item.href) ? 'page' : undefined}>
              {item.label}
            </Link>
          ))}
          <button type="button" className="nav-pill nav-ask" aria-label="Ask Joey, the club’s AI assistant" title="Ask Joey" onPointerEnter={tintRobot} onFocus={tintRobot} onClick={() => { setOpen(false); window.dispatchEvent(new Event('rck:ask')); }}>
            <RobotIcon size={24} />
          </button>
          <Link href="/join" className="nav-cta">Join the Club <span className="nav-cta-arrow" aria-hidden="true"><ArrowRight size={13} /></span></Link>
          <span className="nav-glow" ref={glowRef} aria-hidden="true" />
        </nav>
      </div>
    </header>
  );
}

export function SocialLinks({ className = '' }) {
  const items = [
    ['instagram', Instagram, 'Instagram'], ['facebook', Facebook, 'Facebook'],
    ['linkedin', Linkedin, 'LinkedIn'], ['youtube', Youtube, 'YouTube'],
  ].filter(([k]) => contact.social[k]);
  if (!items.length) return null;
  return (
    <div className={`social ${className}`}>
      {items.map(([k, Icon, label]) => <a key={k} href={contact.social[k]} target="_blank" rel="noreferrer" aria-label={`${club.shortName} on ${label}`}><Icon size={18} /></a>)}
    </div>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-top">
          <div className="footer-brand">
            <Logo />
            <p>{club.tagline}</p>
            <SubscribeForm />
          </div>
          <FooterCol title="Quick Links" items={[['Sponsorship', '/sponsorship'], ['About Us', '/about'], ['Events', '/events'], ['Avenues', '/avenues']]} />
          <FooterCol title="More" items={[['Blog', '/blog'], ['Our Team', '/teams'], ['Reviews', '/reviews'], ['Gallery', '/gallery']]} />
          <FooterCol title="Legal & Policy Links" items={[['Privacy Policy', '/privacy-policy'], ['Terms & Conditions', '/terms-and-conditions'], ['Contact Us', '/contact'], ['Reimbursement claim', '/reimbursement'], ['Admin Portal', '/admin']]} />
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} {club.name} · Club ID {club.clubId} · {club.district}</span>
          <SocialLinks />
          <a href={`mailto:${clubEmail}`} className="footer-mail"><Mail size={15} aria-hidden="true" /> {clubEmail}</a>
          <span className="footer-credit">Made with <Heart className="footer-heart" aria-label="love" /> by <a href="https://gargigaikwad.vercel.app/" target="_blank" rel="noopener">Gargi Gaikwad</a></span>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, items }) {
  return (
    <div className="footer-col">
      <h2 className="footer-heading">{title}</h2>
      {items.map(([n, h]) => <Link href={h} key={h}>{n}</Link>)}
    </div>
  );
}

/* ---------------------------------------------------------------- Forms */

/**
 * Sends a form. With NEXT_PUBLIC_FORM_ENDPOINT set it posts the answers there (Google Sheets via Apps
 * Script, see GOOGLE-SHEETS-SETUP.md, or a form service such as Formspree); otherwise it opens the
 * visitor's email app. `form` names the form, and becomes the sheet tab the answers are saved in.
 */
async function deliver(form, subject, fields) {
  if (FORM_ENDPOINT) {
    // Google Apps Script only accepts "simple" requests from a browser, so for it the JSON goes as plain text.
    const toSheets = /script\.google(usercontent)?\.com/.test(FORM_ENDPOINT);
    const res = await fetch(FORM_ENDPOINT, {
      method: 'POST',
      headers: toSheets ? { 'Content-Type': 'text/plain;charset=utf-8' } : { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ _form: form, _subject: subject, ...fields }),
    });
    if (!res.ok) throw new Error('send failed');
    if (toSheets) {
      const out = await res.json().catch(() => null);
      if (!out?.ok) throw new Error('not saved');
    }
    return 'sent';
  }
  const body = Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join('\n\n');
  window.location.href = `mailto:${clubEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return 'mailto';
}

function SubscribeForm() {
  const [state, setState] = useState('idle');
  async function onSubmit(e) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get('email') ?? '');
    try { setState(await deliver('Club updates', 'Please add me to club updates', { Email: email, Request: 'Keep me posted about upcoming projects and events.' })); }
    catch { setState('error'); }
  }
  return (
    <>
      <form className="subscribe" onSubmit={onSubmit}>
        <Mail size={18} aria-hidden="true" />
        <label className="sr-only" htmlFor="footer-email">Email address for project updates</label>
        <input id="footer-email" name="email" type="email" placeholder="Enter your email" required autoComplete="email" />
        <button type="submit">Subscribe</button>
      </form>
      <p className="form-status" role="status" aria-live="polite">
        {state === 'sent' && 'Thank you, you are on the list.'}
        {state === 'mailto' && 'Your email app should open with the request ready to send.'}
        {state === 'error' && `That did not go through. Please write to ${clubEmail}.`}
      </p>
    </>
  );
}

/**
 * Form that posts to FORM_ENDPOINT when configured, otherwise opens the visitor's email app.
 * fields: [{ name, label, type?, placeholder?, required?, options?, rows?, minLength?, pattern?, title?, autoComplete? }]
 * prefill: name of a field to fill from the ?about= query parameter (e.g. from an event page).
 */
export function MailForm({ title, intro, subject, fields, submitLabel = 'Send Message', prefill, saveTo }) {
  const [state, setState] = useState('idle');
  const formRef = useRef(null);
  useEffect(() => {
    if (!prefill) return;
    const about = new URLSearchParams(window.location.search).get('about');
    const el = formRef.current?.elements.namedItem(prefill);
    if (about && el && !el.value) el.value = `About: ${about}\n\n`;
  }, [prefill]);
  async function onSubmit(e) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const values = Object.fromEntries(fields.map((f) => [f.label, String(data.get(f.name) ?? '').trim()]));
    const who = String(data.get('name') ?? '').trim();
    setState('sending');
    // saveTo: the answers are also saved for the Admin Portal (e.g. Join requests). When that works and no form
    // service is set up, it counts as sent (the email app isn't opened).
    let saved = false;
    if (saveTo) {
      try {
        const res = await fetch(saveTo, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries([...data.entries()].map(([k, v]) => [k, String(v)]))) });
        saved = res.ok;
      } catch { /* sent the usual way below */ }
    }
    try {
      setState(FORM_ENDPOINT || !saved ? await deliver(subject, `${subject}${who ? ` from ${who}` : ''}`, values) : 'sent');
      if (FORM_ENDPOINT || saved) e.target.reset();
    } catch { setState(saved ? 'sent' : 'error'); }
  }
  return (
    <div className="form-card">
      <h2>{title}</h2>
      {intro && <p>{intro}</p>}
      <form ref={formRef} onSubmit={onSubmit}>
        {saveTo && <input className="form-trap" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />}
        {fields.map((f) => {
          const id = `f-${f.name}`;
          return (
            <div className="field" key={f.name}>
              <label htmlFor={id}>{f.label}{!f.required && <span className="optional"> (optional)</span>}</label>
              {f.options ? (
                <PillSelect id={id} name={f.name} options={f.options} ariaLabel={f.label} />
              ) : f.rows ? (
                <textarea id={id} name={f.name} rows={f.rows} placeholder={f.placeholder} required={f.required} minLength={f.minLength} />
              ) : (
                <input id={id} name={f.name} type={f.type ?? 'text'} placeholder={f.placeholder} required={f.required} pattern={f.pattern} title={f.title} autoComplete={f.autoComplete} minLength={f.minLength} />
              )}
              {f.hint && <small className="hint">{f.hint}</small>}
            </div>
          );
        })}
        <p className="consent">By sending this form you agree to the club using these details to reply to you, as described in our <Link href="/privacy-policy">privacy policy</Link>.</p>
        <button type="submit" className="submit-btn" disabled={state === 'sending'}>{state === 'sending' ? 'Sending…' : submitLabel} <ArrowUpRight size={18} aria-hidden="true" /></button>
        <p className={`form-status ${state === 'error' ? 'is-error' : ''}`} role="status" aria-live="polite">
          {state === 'sent' && <><Check size={16} aria-hidden="true" /> Thank you, your message has reached the club. We will reply soon.</>}
          {state === 'mailto' && `Your email app should open with the message ready to send to ${clubEmail}. If nothing opened, write to that address directly.`}
          {state === 'error' && `Sorry, that did not go through. Please write to ${clubEmail}.`}
        </p>
      </form>
    </div>
  );
}

/* ---------------------------------------------------------------- Note wall (Share your experience) */

const NOTE_MAX = 140;
const NOTES_KEY = 'rck-notes';
const NOTE_COLORS = [
  { id: 'sun', label: 'Yellow' },
  { id: 'rose', label: 'Pink' },
  { id: 'mint', label: 'Green' },
  { id: 'sky', label: 'Blue' },
];
// Tiny store over localStorage, so the wall survives reloads and stays in sync across tabs.
let notesMemory = '[]'; // used when the browser blocks storage
const readNotes = () => { try { return localStorage.getItem(NOTES_KEY) ?? '[]'; } catch { return notesMemory; } };
const subscribeNotes = (cb) => {
  window.addEventListener('storage', cb);
  window.addEventListener('rck-notes', cb);
  return () => { window.removeEventListener('storage', cb); window.removeEventListener('rck-notes', cb); };
};
const writeNotes = (list) => {
  const raw = JSON.stringify(list);
  notesMemory = raw;
  try { localStorage.setItem(NOTES_KEY, raw); } catch { /* storage blocked: keep it in memory */ }
  window.dispatchEvent(new Event('rck-notes'));
};
const parseNotes = (raw) => { try { const v = JSON.parse(raw); return Array.isArray(v) ? v : []; } catch { return []; } };

/** "Leave a note" wall: visitors pin short notes in their own browser and can send any note to the club. */
export function NoteWall() {
  const raw = useSyncExternalStore(subscribeNotes, readNotes, () => '[]');
  const notes = useMemo(() => parseNotes(raw), [raw]);
  const [text, setText] = useState('');
  const [name, setName] = useState('');
  const [color, setColor] = useState('sun');
  const [status, setStatus] = useState({}); // note id -> 'sending' | 'sent' | 'mailto' | 'error'
  const left = NOTE_MAX - text.length;

  function pin(e) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    const note = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, text: body.slice(0, NOTE_MAX), name: name.trim().slice(0, 40), color, at: new Date().toISOString() };
    writeNotes([note, ...notes].slice(0, 30));
    setText('');
  }
  async function send(note) {
    setStatus((s) => ({ ...s, [note.id]: 'sending' }));
    try {
      const result = await deliver('Notes', `A note for the club${note.name ? ` from ${note.name}` : ''}`, { Name: note.name || 'Not given', Note: note.text });
      setStatus((s) => ({ ...s, [note.id]: result }));
      if (result === 'sent') writeNotes(parseNotes(readNotes()).map((n) => (n.id === note.id ? { ...n, sent: true } : n)));
    } catch { setStatus((s) => ({ ...s, [note.id]: 'error' })); }
  }
  const remove = (id) => writeNotes(notes.filter((n) => n.id !== id));

  return (
    <div className="note-layout">
      <form className="note-form" onSubmit={pin}>
        <div className="field">
          <label htmlFor="note-text">Your note</label>
          <textarea id="note-text" rows={4} maxLength={NOTE_MAX} required value={text} onChange={(e) => setText(e.target.value)} placeholder="Say hi, share a memory from an event, or tell us what the club meant to you…" />
        </div>
        <div className="field">
          <label htmlFor="note-name">Name <span className="optional">(optional)</span></label>
          <input id="note-name" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Aditi" autoComplete="name" />
        </div>
        <div className="note-form-row">
          <fieldset className="note-swatches">
            <legend className="sr-only">Note colour</legend>
            {NOTE_COLORS.map((c) => (
              <label key={c.id} className={`note-swatch is-${c.id}`} title={c.label}>
                <input type="radio" name="note-color" value={c.id} checked={color === c.id} onChange={() => setColor(c.id)} />
                <span className="sr-only">{c.label}</span>
              </label>
            ))}
          </fieldset>
          <span className={`note-count ${left <= 20 ? 'is-low' : ''}`} aria-live="polite">{left} left</span>
        </div>
        <button type="submit" className="note-pin-btn">Pin it to the wall</button>
        <p className="note-help">The wall lives in your own browser. It is a keepsake, not public. To actually send a note to the club, press “Send to the club” on it.</p>
      </form>

      <div className={`note-wall ${notes.length ? '' : 'is-empty'}`} aria-live="polite">
        {notes.length === 0 ? (
          <div className="note-empty">
            <span className="note-empty-pin" aria-hidden="true" />
            <p>No notes yet. Be the first to pin one.</p>
          </div>
        ) : (
          <ul className="note-list">
            {notes.map((n, i) => {
              const st = n.sent ? 'sent' : status[n.id];
              return (
                <li key={n.id} className={`note is-${n.color}`} style={{ '--tilt': `${[-2, 1.5, -1, 2, -1.5, 1][i % 6]}deg` }}>
                  <span className="note-pin" aria-hidden="true" />
                  <button type="button" className="note-remove" onClick={() => remove(n.id)} aria-label="Remove this note"><X size={13} aria-hidden="true" /></button>
                  <p className="note-text">{n.text}</p>
                  <p className="note-meta">{n.name ? `— ${n.name}` : '— Anonymous'} · {new Date(n.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                  {st === 'sent' ? (
                    <span className="note-sent"><Check size={12} aria-hidden="true" /> Sent to the club</span>
                  ) : (
                    <button type="button" className="note-send" onClick={() => send(n)} disabled={st === 'sending'}>
                      {st === 'sending' ? 'Sending…' : st === 'mailto' ? 'Opened your email app' : st === 'error' ? 'Try again' : 'Send to the club'}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Member badge (lanyard) */

/**
 * A member card that opens the member's lanyard badge when clicked, as on the club's original site.
 * The card's own content is passed as children; a transparent button covers it.
 */
export function MemberBadgeCard({ member, portrait, className = '', children }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={className}>
      {children}
      <button type="button" className="member-open" aria-label={`View ${member.name}'s badge`} onClick={() => setOpen(true)} />
      {open && <MemberBadgeDialog member={member} portrait={portrait} onClose={() => setOpen(false)} />}
    </div>
  );
}

function MemberBadgeDialog({ member, portrait, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => { if (d?.open) d.close(); };
  }, []);
  const close = () => ref.current?.close();
  return (
    <dialog
      ref={ref}
      className="badge-dialog"
      aria-label={`${member.name}, member badge`}
      onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) close(); }}
    >
      <button type="button" className="badge-close" onClick={close} aria-label="Close badge"><X size={16} aria-hidden="true" /></button>
      <p className="sr-only">Member badge. Drag to swing it, tap it to flip and see their roles.</p>
      <LanyardBadge
        height="min(82svh, 640px)"
        cardWidth={230}
        strapText="rotaract club of khopoli"
        strapLabel={`RID 3131 · ${rotaractYear}`}
        strapColor="#b5174f"
        inkColor="#f2b51c"
        front={
          <div className="badge-face badge-front">
            <div className="badge-photo">
              {portrait ? <Image src={portrait} alt="" fill sizes="240px" draggable={false} /> : <span aria-hidden="true">{initials(member.name)}</span>}
            </div>
            <div className="badge-id">
              <p className="badge-kicker">Rotaract Khopoli</p>
              <p className="badge-name">{member.name}</p>
            </div>
          </div>
        }
        back={
          <div className="badge-face badge-back">
            <p className="badge-kicker is-blue">Portfolio</p>
            <p className="badge-name is-big">{member.name}</p>
            <ul>{member.roles.map((r) => <li key={r}>{r}</li>)}</ul>
          </div>
        }
      />
    </dialog>
  );
}

/* ---------------------------------------------------------------- Hover to expand */

// Where the mouse last was, shared by every hover-to-open element. When content opens or closes,
// the page moves under a still mouse and the browser fires pointer events at the new element;
// comparing with this position ignores those, so one opening never sets off a chain of others.
const lastPointer = { x: -1, y: -1 };

/** Calls `onIntent` when a mouse rests on (or moves across) an element for `delay` ms. Touch is ignored. */
function useHoverIntent(onIntent, delay = 220) {
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const onPointerMove = (e) => {
    if (e.pointerType !== 'mouse') return;
    const moved = Math.abs(e.clientX - lastPointer.x) + Math.abs(e.clientY - lastPointer.y) > 1;
    lastPointer.x = e.clientX;
    lastPointer.y = e.clientY;
    if (!moved || timer.current) return;
    timer.current = window.setTimeout(() => { timer.current = 0; onIntent(); }, delay);
  };
  const onPointerLeave = () => { window.clearTimeout(timer.current); timer.current = 0; };
  return { onPointerMove, onPointerLeave };
}

/**
 * A leader's message: the first paragraphs, then the rest unfolding smoothly when the mouse rests on
 * the message (or the button is pressed). It stays open after the mouse leaves; "Show less" folds it.
 */
export function LeaderLetter({ title, greeting, preview = [], rest = [], signoff = null }) {
  const [open, setOpen] = useState(false);
  const hover = useHoverIntent(() => setOpen(true), 260);
  const id = useId();
  return (
    <div className={`leader-letter ${open ? 'is-open' : ''}`} {...(rest.length ? hover : {})}>
      {title && <h3>{title}</h3>}
      {greeting && <p className="leader-greeting">{greeting}</p>}
      {preview.map((para) => <p key={para.slice(0, 48)}>{para}</p>)}
      {rest.length > 0 ? (
        <>
          <div className="letter-more" id={id} inert={!open}>
            <div>
              {rest.map((para) => <p key={para.slice(0, 48)}>{para}</p>)}
              {signoff}
            </div>
          </div>
          <button type="button" className="letter-toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
            {open ? 'Show less' : 'Read the full message'} <span aria-hidden="true">{open ? '\u2212' : '+'}</span>
          </button>
        </>
      ) : signoff}
    </div>
  );
}

/* ---------------------------------------------------------------- FAQs */

/** FAQ accordion. Click a question, or rest the mouse on it, to open it (one open at a time). */
export function FaqList({ items, firstOpen = true }) {
  const [expanded, setExpanded] = useState(firstOpen ? 0 : -1);
  return (
    <div className="faq-items">
      {items.map((f, i) => (
        <FaqItem key={f.q} f={f} open={expanded === i} onToggle={() => setExpanded(expanded === i ? -1 : i)} onHover={() => setExpanded(i)} />
      ))}
    </div>
  );
}

function FaqItem({ f, open, onToggle, onHover }) {
  const hover = useHoverIntent(() => { if (!open) onHover(); }, 200);
  const id = `faq-${f.q.replace(/\W+/g, '-').toLowerCase()}`;
  return (
    <div className={`faq-item ${open ? 'is-open' : ''}`} {...hover}>
      <h3>
        <button type="button" aria-expanded={open} aria-controls={id} onClick={onToggle}>
          <span>{f.q}</span><span className="faq-icon" aria-hidden="true"><Plus size={19} /></span>
        </button>
      </h3>
      <div id={id} className="faq-answer" inert={!open}><div><p>{f.a}</p></div></div>
    </div>
  );
}

export function FaqSearch({ groups }) {
  const [q, setQ] = useState('');
  const term = q.trim().toLowerCase();
  const filtered = useMemo(() => groups
    .map((g) => ({ ...g, items: g.items.filter((f) => !term || `${f.q} ${f.a}`.toLowerCase().includes(term)) }))
    .filter((g) => g.items.length), [groups, term]);
  return (
    <>
      <div className="search-box">
        <Search size={20} aria-hidden="true" />
        <label className="sr-only" htmlFor="faq-search">Search questions</label>
        <input id="faq-search" type="search" placeholder="Search questions, e.g. fees, meetings, age" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <p className="sr-only" role="status" aria-live="polite">{filtered.reduce((n, g) => n + g.items.length, 0)} questions shown</p>
      {filtered.length === 0 && <p className="empty-note">No questions match “{q}”. <Link href="/contact">Ask us directly</Link>.</p>}
      {filtered.map((g) => (
        <div className="faq-group" key={g.title}>
          <h2>{g.title}</h2>
          <FaqList items={g.items} firstOpen={false} key={term} />
        </div>
      ))}
    </>
  );
}

/* ---------------------------------------------------------------- Events */

/** The visitor's current time: null while rendering on the server, a fixed timestamp once in the browser. */
let clientNow;
const noopSubscribe = () => () => {};
function useNow() {
  return useSyncExternalStore(noopSubscribe, () => (clientNow ??= Date.now()), () => null);
}

/** Upcoming / Completed badge, worked out in the visitor's browser so it never goes stale between deploys. */
export function EventStatus({ event, className = '' }) {
  const now = useNow();
  const past = now === null ? isPast(event) : isPast(event, now);
  return <span className={`status ${past ? 'is-past' : 'is-upcoming'} ${className}`} suppressHydrationWarning>{past ? 'Completed' : 'Upcoming'}</span>;
}

export function EventCard({ e, i = 0, headingLevel = 3 }) {
  const H = `h${headingLevel}`;
  return (
    <article className="event-card">
      <Link href={`/events/${e.slug}`} className="event-card-photo" tabIndex={-1} aria-hidden="true">
        <Photo src={e.image} alt="" label={e.title} tone={i} sizes="(max-width: 700px) 100vw, (max-width: 1040px) 50vw, 33vw" />
      </Link>
      <div className="event-card-body">
        <div className="event-card-meta"><span className="chip">{e.avenue}</span><EventStatus event={e} /></div>
        <H>{e.title}</H>
        <p>{e.summary}</p>
        <dl className="event-card-facts">
          <div><dt>Date</dt><dd>{formatDateRange(e)}</dd></div>
          <div><dt>Venue</dt><dd>{e.venue}</dd></div>
        </dl>
        <Link href={`/events/${e.slug}`} className="card-btn">View Event<span className="sr-only">: {e.title}</span></Link>
      </div>
    </article>
  );
}

/**
 * A pill switch whose white thumb glides to the chosen option. The thumb takes the chosen button's own
 * width and position, so it fits any label and screen size. Until the script runs, the chosen button
 * simply has the white background itself.
 */
export function Segmented({ options, value, onChange, label }) {
  const box = useRef(null);
  const thumb = useRef(null);
  useLayoutEffect(() => {
    const el = box.current;
    const t = thumb.current;
    if (!el || !t) return undefined;
    const place = () => {
      const b = el.querySelector('[aria-pressed="true"]');
      if (!b) return;
      t.style.width = `${b.offsetWidth}px`;
      t.style.height = `${b.offsetHeight}px`;
      t.style.transform = `translate(${b.offsetLeft}px, ${b.offsetTop}px)`; // the row can wrap on narrow screens
    };
    place();
    el.dataset.thumb = '';
    const raf = requestAnimationFrame(() => { el.dataset.ready = ''; }); // glide only after the first placement
    const ro = new ResizeObserver(place);
    ro.observe(el);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [value]);
  return (
    <div className="segmented" ref={box} role="group" aria-label={label}>
      <span className="segmented-thumb" ref={thumb} aria-hidden="true" />
      {options.map(([k, l]) => (
        <button key={k} type="button" aria-pressed={value === k} className={value === k ? 'is-active' : ''} onClick={() => onChange(k)}>{l}</button>
      ))}
    </div>
  );
}

/**
 * The site's dropdown: a pill button that opens a floating card of pill-shaped options, used instead of
 * the browser's own select menu. It behaves like a select: arrow keys, Home/End, Enter or Space to pick,
 * Escape to close, typing a letter jumps to an option, and a click outside closes it. In a form, a hidden
 * input carries the value, and the form's reset puts it back to the default. The open list is drawn in a
 * layer on top of the page (so cards and sections below can never cover it) and follows its button
 * when the page scrolls or resizes.
 */
export function PillSelect({ id, name, options, value: controlled, defaultValue, onChange, ariaLabel, className = '', multiple = false, placeholder = 'None' }) {
  const initial = defaultValue ?? options[0];
  const [inner, setInner] = useState(initial);
  const value = controlled ?? inner;
  // multiple: `value` is an array; picking an option ticks or unticks it and the list stays open.
  const picked = (o) => (multiple ? (value ?? []).includes(o) : o === value);
  const shown = multiple ? ((value ?? []).length ? value.join(', ') : placeholder) : value;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState(null); // where the open list sits on screen
  const wrap = useRef(null);
  const btn = useRef(null);
  const list = useRef(null);
  const typed = useRef({ text: '', at: 0 });
  const listId = useId();

  const place = useCallback(() => {
    const r = btn.current.getBoundingClientRect();
    const need = Math.min(340, options.length * 46 + 14);
    const below = window.innerHeight - r.bottom;
    const up = below < need + 16 && r.top > below;
    const room = (up ? r.top : below) - 24; // keep the list on screen, scrolling inside it if needed
    setPos({ left: r.left, width: r.width, up, top: up ? undefined : r.bottom + 8, bottom: up ? window.innerHeight - r.top + 8 : undefined, maxHeight: Math.max(160, Math.min(340, room)) });
  }, [options.length]);
  const show = () => {
    place();
    setActive(multiple ? 0 : Math.max(0, options.indexOf(value)));
    setOpen(true);
  };
  const close = (refocus = true) => { setOpen(false); if (refocus) btn.current?.focus(); };
  const choose = (v) => {
    if (multiple) { const list = value ?? []; onChange?.(list.includes(v) ? list.filter((x) => x !== v) : options.filter((o) => o === v || list.includes(o))); return; }
    if (controlled === undefined) setInner(v);
    if (v !== value) onChange?.(v);
    close();
  };

  useEffect(() => {
    if (!open) return undefined;
    list.current?.focus({ preventScroll: true });
    const away = (e) => { if (!wrap.current?.contains(e.target) && !list.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      document.removeEventListener('pointerdown', away);
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [open, place]);
  useEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);
  useEffect(() => {
    const form = wrap.current?.closest('form');
    if (!form) return undefined;
    const reset = () => setInner(initial);
    form.addEventListener('reset', reset);
    return () => form.removeEventListener('reset', reset);
  }, [initial]);

  const onListKey = (e) => {
    const last = options.length - 1;
    const moves = { ArrowDown: Math.min(last, active + 1), ArrowUp: Math.max(0, active - 1), Home: 0, End: last };
    if (e.key in moves) { e.preventDefault(); setActive(moves[e.key]); return; }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(options[active]); return; }
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key === 'Tab') { setOpen(false); return; }
    if (e.key.length === 1 && /\S/.test(e.key)) {
      const now = e.timeStamp;
      typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : '') + e.key.toLowerCase(), at: now };
      const from = typed.current.text.length > 1 ? active : active + 1;
      const order = [...options.slice(from), ...options.slice(0, from)];
      const hit = order.find((o) => o.toLowerCase().startsWith(typed.current.text));
      if (hit) setActive(options.indexOf(hit));
    }
  };

  return (
    <div ref={wrap} className={`pill-select ${open ? 'is-open' : ''} ${className}`}>
      <button
        ref={btn} id={id} type="button" className="pill-select-btn"
        aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? listId : undefined}
        aria-label={ariaLabel ? `${ariaLabel}: ${shown}` : undefined}
        onClick={() => (open ? close(false) : show())}
        onKeyDown={(e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); show(); } }}
      >
        <span className={`pill-select-value${multiple && !(value ?? []).length ? ' is-placeholder' : ''}`}>{shown}</span>
        <span className="pill-select-chev" aria-hidden="true"><ChevronDown size={12} /></span>
      </button>
      {name && <input type="hidden" name={name} value={multiple ? (value ?? []).join(', ') : value} />}
      {open && pos && createPortal(
        <ul
          ref={list} id={listId} className={`pill-select-list ${pos.up ? 'is-up' : ''}${multiple ? ' is-multi' : ''}`} role="listbox" tabIndex={-1} aria-multiselectable={multiple || undefined}
          style={{ left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom, maxHeight: pos.maxHeight }}
          aria-label={ariaLabel} aria-activedescendant={`${listId}-${active}`} onKeyDown={onListKey}
        >
          {options.map((o, i) => (
            <li
              key={o} id={`${listId}-${i}`} role="option" aria-selected={picked(o)}
              className={`pill-select-option ${i === active ? 'is-active' : ''}`}
              onPointerMove={() => setActive(i)} onClick={() => choose(o)}
            >
              <span>{o}</span>
              {picked(o) && <Check size={12} aria-hidden="true" />}
            </li>
          ))}
        </ul>,
        document.body,
      )}
    </div>
  );
}

/** /reimbursement: a member asks to be paid back, with a photo of the bill (lands in the Admin Portal). */
export function ClaimForm({ events }) {
  const [state, setState] = useState({ kind: 'idle', text: '' });
  const [date, setDate] = useState('');
  const [event, setEvent] = useState('Not for an event');
  const formRef = useRef(null);
  async function onSubmit(e) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const file = data.get('receipt');
    if (!date) { setState({ kind: 'error', text: 'Please choose the date on the bill.' }); return; }
    if (!(file instanceof File) || !file.size) { setState({ kind: 'error', text: 'Please add a photo of the receipt.' }); return; }
    setState({ kind: 'sending', text: '' });
    try {
      const { preparePhoto } = await import('./admin/shared');
      const { data: receipt } = await preparePhoto(file, { max: 1600 });
      const res = await fetch('/api/claim', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: data.get('name'), phone: data.get('phone'), description: data.get('description'), amount: data.get('amount'), date, event: event === 'Not for an event' ? '' : event, receipt, website: data.get('website') }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error || 'Sorry, that did not go through. Please try again.');
      formRef.current?.reset(); setDate(''); setEvent('Not for an event');
      setState({ kind: 'sent', text: 'Sent. The Treasurer will check it and pay you back; you’ll hear from the club once it’s done.' });
    } catch (err) { setState({ kind: 'error', text: err.message }); }
  }
  return (
    <div className="form-card">
      <h2>Ask to be paid back</h2>
      <p>For money you spent from your own pocket on club work. Use the phone number the club has for you.</p>
      <form ref={formRef} onSubmit={onSubmit}>
        <input className="form-trap" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
        <div className="field"><label htmlFor="c-name">Your name</label><input id="c-name" name="name" required autoComplete="name" placeholder="Full name" /></div>
        <div className="field"><label htmlFor="c-phone">Your phone</label><input id="c-phone" name="phone" type="tel" required pattern="[0-9]{10}" title="Enter a 10-digit phone number" autoComplete="tel-national" placeholder="10-digit mobile number" /></div>
        <div className="field"><label htmlFor="c-desc">What it was for</label><input id="c-desc" name="description" required minLength={3} maxLength={200} placeholder="For example: Banners for the blood donation camp" /></div>
        <div className="field"><label htmlFor="c-amount">Amount (₹)</label><input id="c-amount" name="amount" required inputMode="decimal" pattern="[0-9]+(\.[0-9]{1,2})?" title="Numbers only, for example 450" placeholder="0" /></div>
        <div className="field"><label htmlFor="c-date">Date on the bill</label><DatePicker id="c-date" ariaLabel="Date on the bill" value={date} max={(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })()} onChange={setDate} /></div>
        <div className="field"><label htmlFor="c-event">Event <span className="optional">(optional)</span></label><PillSelect id="c-event" options={['Not for an event', ...events]} value={event} ariaLabel="Event" onChange={setEvent} /></div>
        <div className="field"><label htmlFor="c-receipt">Photo of the receipt</label><input id="c-receipt" name="receipt" type="file" accept="image/*" required /><small className="hint">A clear photo of the bill. It is stored privately; only the club’s board can see it.</small></div>
        <button type="submit" className="submit-btn" disabled={state.kind === 'sending'}>{state.kind === 'sending' ? 'Sending…' : 'Send claim'} <ArrowUpRight size={18} aria-hidden="true" /></button>
        <p className={`form-status ${state.kind === 'error' ? 'is-error' : ''}`} role="status" aria-live="polite">
          {state.text && <>{state.kind === 'sent' && <Check size={16} aria-hidden="true" />}{state.text}</>}
        </p>
      </form>
    </div>
  );
}

/* ---------------------------------------------------------------- Date picker */

const DP_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DP_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const dpIso = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const dpParts = (iso) => { const [y, m, d] = iso.split('-').map(Number); return { y, m: m - 1, d }; };
const dpValid = (iso) => typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(iso);
const dpToday = () => { const t = new Date(); return dpIso(t.getFullYear(), t.getMonth(), t.getDate()); };
const dpAdd = (iso, days) => { const { y, m, d } = dpParts(iso); const t = new Date(Date.UTC(y, m, d + days)); return dpIso(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()); };
const dpAddMonths = (iso, n) => { const { y, m, d } = dpParts(iso); const last = new Date(Date.UTC(y, m + n + 1, 0)).getUTCDate(); const t = new Date(Date.UTC(y, m + n, Math.min(d, last))); return dpIso(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()); };
const dpWeekday = (iso) => { const { y, m, d } = dpParts(iso); return (new Date(Date.UTC(y, m, d)).getUTCDay() + 6) % 7; }; // Monday = 0
/** "Fri, 27 Nov 2026" (or "27 Nov" without the year, for birthdays). */
export const formatDate = (iso, { year = true, weekday = true } = {}) => {
  if (!dpValid(iso)) return '';
  const { y, m, d } = dpParts(iso);
  return `${weekday ? `${DP_DAYS[dpWeekday(iso)].slice(0, 3)}, ` : ''}${d} ${DP_MONTHS[m].slice(0, 3)}${year ? ` ${y}` : ''}`;
};

/**
 * A date field in the site's own style: a pill that opens a calendar. Month and year can be picked from the
 * header (handy for birthdays), "Today" jumps to today, and an optional field can be cleared. Keyboard:
 * arrow keys move a day or a week, Page Up/Down a month, Home/End the week, Enter picks, Escape closes.
 * value / onChange use "YYYY-MM-DD" ('' when empty).
 */
export function DatePicker({ id, value = '', onChange, min, max, ariaLabel, placeholder = 'Choose a date', clearable = false, showYear = true, startView = 'days', startYear }) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState('days'); // 'days' | 'months' | 'years'
  const [cursor, setCursor] = useState(''); // the day that has keyboard focus (and sets the month shown)
  const [pos, setPos] = useState(null);
  const wrap = useRef(null);
  const btn = useRef(null);
  const pop = useRef(null);
  const gridId = useId();
  const today = dpToday();
  const allowed = (iso) => (!min || iso >= min) && (!max || iso <= max);

  const place = useCallback(() => {
    const r = btn.current.getBoundingClientRect();
    const width = Math.min(window.innerWidth - 24, 344); // a calendar-sized box, whatever the field's width
    const left = Math.min(Math.max(12, r.left), window.innerWidth - width - 12);
    setPos({ left, width, above: r.top, below: r.bottom });
  }, []);
  // Below the field when it fits, else above it, else as high as the screen allows: always fully on screen.
  useLayoutEffect(() => {
    const el = pop.current;
    if (!open || !pos || !el) return;
    const h = el.offsetHeight;
    const room = window.innerHeight;
    const up = room - pos.below < h + 16 && pos.above >= h + 16;
    const top = room - pos.below >= h + 16 ? pos.below + 8 : up ? pos.above - h - 8 : Math.max(12, room - h - 12);
    el.style.top = `${Math.round(top)}px`;
    el.classList.toggle('is-up', up);
  }, [open, pos, view, cursor]);
  const show = () => {
    place();
    const base = dpValid(value) ? value : startYear ? dpIso(startYear, 0, 1) : allowed(today) ? today : (min || today);
    setCursor(base);
    setView(!dpValid(value) && startView === 'years' ? 'years' : 'days');
    setOpen(true);
  };
  const close = (refocus = true) => { setOpen(false); if (refocus) btn.current?.focus(); };
  const pick = (iso) => { if (!allowed(iso)) return; onChange?.(iso); close(); };

  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (!wrap.current?.contains(e.target) && !pop.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => { document.removeEventListener('pointerdown', away); window.removeEventListener('scroll', place, true); window.removeEventListener('resize', place); };
  }, [open, place]);
  // Keep keyboard focus on the highlighted day (or month / year).
  useEffect(() => {
    if (!open) return;
    const el = pop.current?.querySelector('[data-focus="true"]');
    el?.focus({ preventScroll: true });
  }, [open, cursor, view]);

  const shown = cursor && dpValid(cursor) ? dpParts(cursor) : dpParts(today);
  const first = dpIso(shown.y, shown.m, 1);
  const lead = dpWeekday(first);
  const daysIn = new Date(Date.UTC(shown.y, shown.m + 1, 0)).getUTCDate();
  const cells = Array.from({ length: Math.ceil((lead + daysIn) / 7) * 7 }, (_, i) => dpAdd(first, i - lead));
  const yearStart = shown.y - (((shown.y % 12) + 12) % 12);

  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (view !== 'days') return;
    const moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (e.key in moves) { e.preventDefault(); setCursor((c) => dpAdd(c, moves[e.key])); return; }
    if (e.key === 'PageUp' || e.key === 'PageDown') { e.preventDefault(); setCursor((c) => dpAddMonths(c, (e.key === 'PageUp' ? -1 : 1) * (e.shiftKey ? 12 : 1))); return; }
    if (e.key === 'Home') { e.preventDefault(); setCursor((c) => dpAdd(c, -dpWeekday(c))); return; }
    if (e.key === 'End') { e.preventDefault(); setCursor((c) => dpAdd(c, 6 - dpWeekday(c))); return; }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(cursor); }
  };
  const step = (dir) => {
    if (view === 'days') setCursor((c) => dpAddMonths(c, dir));
    else if (view === 'months') setCursor((c) => dpAddMonths(c, dir * 12));
    else setCursor((c) => dpAddMonths(c, dir * 144));
  };
  const label = view === 'days' ? `${DP_MONTHS[shown.m]} ${shown.y}` : view === 'months' ? String(shown.y) : `${yearStart} – ${yearStart + 11}`;
  const text = dpValid(value) ? formatDate(value, { year: showYear }) : placeholder;

  return (
    <div ref={wrap} className={`pill-select date-picker ${open ? 'is-open' : ''}`}>
      <button
        ref={btn} id={id} type="button" className="pill-select-btn"
        aria-haspopup="dialog" aria-expanded={open} aria-label={ariaLabel ? `${ariaLabel}: ${dpValid(value) ? formatDate(value, { year: showYear }) : 'not set'}` : undefined}
        onClick={() => (open ? close(false) : show())}
        onKeyDown={(e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); show(); } }}
      >
        <span className={`pill-select-value${dpValid(value) ? '' : ' is-placeholder'}`}>{text}</span>
        <span className="pill-select-chev date-picker-icon" aria-hidden="true"><CalendarIcon size={13} /></span>
      </button>
      {open && pos && createPortal(
        <div
          ref={pop} className="date-pop" role="dialog" aria-label={ariaLabel || 'Choose a date'} onKeyDown={onKey}
          style={{ left: pos.left, width: pos.width, top: pos.below + 8 }}
        >
          <div className="date-pop-head">
            <button type="button" className="date-pop-nav" aria-label={view === 'days' ? 'Previous month' : view === 'months' ? 'Previous year' : 'Earlier years'} onClick={() => step(-1)}><ChevronLeft size={12} /></button>
            <button type="button" className="date-pop-title" aria-label={view === 'days' ? `${label}: choose a month or year` : view === 'months' ? `${label}: choose a year` : label} onClick={() => setView(view === 'days' ? 'months' : view === 'months' ? 'years' : 'days')}>
              {label} <ChevronDown size={10} aria-hidden="true" />
            </button>
            <button type="button" className="date-pop-nav" aria-label={view === 'days' ? 'Next month' : view === 'months' ? 'Next year' : 'Later years'} onClick={() => step(1)}><ChevronRight size={12} /></button>
          </div>

          {view === 'days' && (
            <div className="date-pop-grid" role="grid" id={gridId} aria-label={label}>
              {DP_DAYS.map((d) => <span key={d} className="date-pop-dow" aria-hidden="true">{d.slice(0, 2)}</span>)}
              {cells.map((iso) => {
                const { m, d } = dpParts(iso);
                const outside = m !== shown.m;
                return (
                  <button
                    key={iso} type="button" role="gridcell" tabIndex={iso === cursor ? 0 : -1} data-focus={iso === cursor}
                    className={`date-pop-day${outside ? ' is-outside' : ''}${iso === today ? ' is-today' : ''}${iso === value ? ' is-picked' : ''}`}
                    aria-selected={iso === value} aria-label={formatDate(iso)} disabled={!allowed(iso)}
                    onClick={() => pick(iso)}
                  >{d}</button>
                );
              })}
            </div>
          )}
          {view === 'months' && (
            <div className="date-pop-list">
              {DP_MONTHS.map((name, m) => (
                <button key={name} type="button" data-focus={m === shown.m} className={`date-pop-cell${m === shown.m ? ' is-picked' : ''}`} onClick={() => { setCursor(dpIso(shown.y, m, Math.min(shown.d, new Date(Date.UTC(shown.y, m + 1, 0)).getUTCDate()))); setView('days'); }}>{name.slice(0, 3)}</button>
              ))}
            </div>
          )}
          {view === 'years' && (
            <div className="date-pop-list">
              {Array.from({ length: 12 }, (_, i) => yearStart + i).map((y) => (
                <button key={y} type="button" data-focus={y === shown.y} className={`date-pop-cell${y === shown.y ? ' is-picked' : ''}`} onClick={() => { setCursor(dpIso(y, shown.m, Math.min(shown.d, new Date(Date.UTC(y, shown.m + 1, 0)).getUTCDate()))); setView('months'); }}>{y}</button>
              ))}
            </div>
          )}

          <div className="date-pop-foot">
            {allowed(today) && <button type="button" className="date-pop-link" onClick={() => pick(today)}>Today</button>}
            {view !== 'days' && <button type="button" className="date-pop-link" onClick={() => setView('days')}>Back to days</button>}
            {clearable && dpValid(value) && <button type="button" className="date-pop-link is-clear" onClick={() => { onChange?.(''); close(); }}>Clear</button>}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

export function EventsExplorer({ events, perPage = 6 }) {
  const [page, setPage] = useState(1);
  const [when, setWhen] = useState('all');
  const [avenue, setAvenue] = useState('All avenues');
  const now = useNow();
  const avenueNames = ['All avenues', ...new Set(events.map((e) => e.avenue))];
  const list = events.filter((e) => (avenue === 'All avenues' || e.avenue === avenue)
    && (when === 'all' || now === null || (when === 'past' ? isPast(e, now) : !isPast(e, now))));
  const upcomingCount = now === null ? null : events.filter((e) => !isPast(e, now)).length;
  return (
    <>
      {upcomingCount === 0 && (
        <div className="notice-banner">
          <div><strong>The next calendar is being finalised.</strong><p>Project dates for the new Rotaract year are being confirmed with the board. Write to us to hear first.</p></div>
          <Btn href="/contact?about=Upcoming%20events" kind="dark">Get Notified</Btn>
        </div>
      )}
      <div className="filters" role="group" aria-label="Filter events">
        <Segmented label="Show" options={[['all', 'All'], ['upcoming', 'Upcoming'], ['past', 'Completed']]} value={when} onChange={(k) => { setWhen(k); setPage(1); }} />
        <PillSelect id="avenue-filter" options={avenueNames} value={avenue} ariaLabel="Filter by avenue" onChange={(v) => { setAvenue(v); setPage(1); }} />
      </div>
      <p className="sr-only" role="status" aria-live="polite">{list.length} events shown</p>
      {list.length ? (
        <>
          {/* Keyed by the filters, so the cards fade up again whenever the selection changes */}
          <div className="card-grid" key={`${when}|${avenue}|${page}`}>{list.slice((page - 1) * perPage, page * perPage).map((e, i) => <EventCard e={e} i={i} key={e.slug} headingLevel={2} />)}</div>
          {list.length > perPage && (
            <nav className="pagination" aria-label="Event pages">
              {Array.from({ length: Math.ceil(list.length / perPage) }, (_, n) => (
                <button key={n} type="button" className={page === n + 1 ? 'is-active' : ''} aria-current={page === n + 1 ? 'page' : undefined} onClick={() => setPage(n + 1)}>{n + 1}</button>
              ))}
              <button type="button" aria-label="Next page" disabled={page * perPage >= list.length} onClick={() => setPage(page + 1)}><ArrowRight size={16} /></button>
            </nav>
          )}
        </>
      ) : (
        <p className="empty-note">No events match these filters yet.</p>
      )}
    </>
  );
}

export function EventActions({ event }) {
  const [copied, setCopied] = useState(false);
  const now = useNow(); // null on the server, so the static page and the browser agree
  const addToCalendar = () => downloadIcs([event], `${event.slug}.ics`);
  async function share() {
    const data = { title: event.title, text: event.summary, url: window.location.href };
    try {
      if (navigator.share) { await navigator.share(data); return; }
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true); setTimeout(() => setCopied(false), 2500);
    } catch { /* user cancelled */ }
  }
  return (
    <div className="event-actions">
      {now !== null && !isPast(event, now) && <button type="button" className="chip-btn" onClick={addToCalendar}><CalendarPlus size={16} aria-hidden="true" /> Add to Calendar</button>}
      <button type="button" className="chip-btn" onClick={share}><Share2 size={16} aria-hidden="true" /> {copied ? 'Link Copied' : 'Share'}</button>
    </div>
  );
}

/* ---------------------------------------------------------------- Motion */

/**
 * Kindora-style scroll reveal (the same effects as its AOS setup: 0.6s ease, small distances, staggered grids).
 * Rules map selectors to an effect, a base delay and a per-item stagger. Content stays visible without JS
 * and for visitors who prefer reduced motion.
 */
/**
 * Buttons light up in a different colour each on hover (Rotary blue, cranberry, green, gold,
 * Interact blue, coral; see [data-hue] in globals.css). Neighbouring buttons get different colours,
 * and a button inside a "ways" card takes the colour of that card's icon.
 */
const HUE_SELECTOR = '.btn, .card-btn, .nav-cta, .submit-btn, .chip-btn, .pill-links a, .note-pin-btn, .letter-toggle, .back-link';
const ICON_HUE = { 'c-0': '2', 'c-1': '3', 'c-2': '5' }; // green, gold, coral icons
function tintButtons() {
  document.querySelectorAll(HUE_SELECTOR).forEach((el, i) => {
    if (el.dataset.hue) return;
    const icon = el.closest('.way, .value')?.querySelector('.way-icon');
    const fromIcon = icon && Object.keys(ICON_HUE).find((c) => icon.classList.contains(c));
    el.dataset.hue = fromIcon ? ICON_HUE[fromIcon] : String(i % 6);
  });
}

const REVEAL_RULES = [
  ['.home-hero-copy', 'fade-up', 150],
  ['.home-hero-art .hero-quote, .home-hero-art .story-reel, .home-hero-art .hero-info-card, .home-hero-art .hero-small-tag', 'fade-up', 150],
  ['.donorline .avatar, .cta-stat .avatar', 'fade-right', 100, 200],
  ['.volunteer-copy li', 'zoom-in', 50, 150],
  ['.quote-card', 'zoom-out', 50, 100],
  ['.gallery-item', 'zoom-in', 0, 80, 4],
  ['.faq-item', 'fade-up', 50, 100],
  ['.card-grid > *, .post-grid > *, .package-grid > *, .contact-cards > *, .avenue-grid > *', 'fade-up', 0, 100, 3],
  ['.counters > *, .stat-cards > *', 'fade-up', 50, 100],
  ['.wide-banner-card', 'zoom-in', 150],
  ['.section-intro, .split-intro, .team-head, .strip-title, .page-hero-inner, .faq-head, .cta-band, .detail-hero .container > *', 'fade-up', 150],
  ['.metric-grid, .story-block > *', 'fade-up', 100],
  ['.footer-top', 'fade-up', 150],
  ['.home-hero-art > .photo, .home-hero-art > .photo-fallback', 'zoom-out', 0],
  ['.volunteer-band, .wide-banner, .center-row, .small-note, .faq-group > h2', 'fade-up', 150],
  ['.error-page .container > *', 'fade-up', 100, 100],
  ['.note-head, .note-layout > *', 'fade-up', 150],
  ['.post-featured, .post-hero-head, .post-cover, .post-prose, .leader, .about-text, .timeline, .four-way, .focus-grid, .ways-grid, .value-grid, .logo-strip, .impact-band, .facts-grid, .green-counter, .yellow-band, .featured-card, .page-hero-wide, .form-layout > *, .donate-grid > *, .prose.narrow, .filters, .notice-banner, .pill-links', 'fade-up', 200],
];

const introPlaying = () => document.documentElement.classList.contains('intro-on') || Boolean(document.querySelector('.intro.is-playing'));

/** Numbers that count up when they scroll into view (like Kindora's stats). Years and ranges are left alone. */
const COUNT_SELECTOR = '.metric-card > strong, .stat-boxes b, .counters strong, .impact-band dd, .stat-cards dd, .green-counter strong, .hero-info-card b, .outcome-grid dd';

function countUp(el) {
  const final = el.textContent;
  const m = final.match(/^([^\d]*)([\d,]*\.?\d+)(.*)$/);
  if (!m || /^(19|20)\d\d$/.test(m[2]) || /^\s*-/.test(m[3])) return;
  const [, prefix, numText, suffix] = m;
  const target = parseFloat(numText.replace(/,/g, ''));
  const decimals = (numText.split('.')[1] || '').length;
  const commas = numText.includes(',');
  const fmt = (v) => {
    const n = v.toFixed(decimals);
    return commas ? Number(n).toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : n;
  };
  el.setAttribute('aria-label', final);
  const start = performance.now();
  const duration = 2000;
  const tick = (now) => {
    const t = Math.min(1, Math.max(0, (now - start) / duration)); // rAF time can be slightly earlier than start
    const eased = 1 - (1 - t) ** 3;
    el.textContent = `${prefix}${fmt(target * eased)}${suffix}`;
    if (t < 1) requestAnimationFrame(tick); else { el.textContent = final; el.removeAttribute('aria-label'); }
  };
  el.textContent = `${prefix}${fmt(0)}${suffix}`;
  requestAnimationFrame(tick);
}

export function ScrollReveal() {
  const pathname = usePathname();
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (en.isIntersecting) { en.target.setAttribute('data-aos-in', ''); io.unobserve(en.target); } // an attribute, not a class: React rewrites className on re-render
    }), { rootMargin: '0px 0px -60px 0px' });
    // Elements this effect run is watching. Tracked here rather than via data-aos, because during a page
    // change the previous run can tag new-page elements just before it is torn down; those must still be watched.
    const watched = new WeakSet();
    const apply = () => {
      for (const [selector, effect, base, step = 0, cycle = 0] of REVEAL_RULES) {
        document.querySelectorAll(selector).forEach((el) => {
          if (watched.has(el) || el.hasAttribute('data-aos-in') || el.closest('.marquee')) return;
          // While the home intro plays it animates the hero photo itself; mark it as shown so it is never re-hidden.
          if (introPlaying() && el.closest('.home-hero-art')) { el.setAttribute('data-aos-in', ''); return; }
          watched.add(el);
          let delay = base;
          if (step) {
            const siblings = [...el.parentElement.children].filter((c) => c.matches(selector));
            const i = siblings.indexOf(el);
            delay += (cycle ? i % cycle : i) * step;
          }
          el.dataset.aos = effect;
          el.style.setProperty('--aos-delay', `${delay}ms`);
          io.observe(el);
        });
      }
    };
    apply();
    tintButtons();
    const counter = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (en.isIntersecting) { counter.unobserve(en.target); en.target.dataset.counted = 'done'; countUp(en.target); }
    }), { threshold: 0.6 });
    const countWatched = new WeakSet();
    const watchCounts = () => document.querySelectorAll(COUNT_SELECTOR).forEach((el) => {
      if (el.dataset.counted === 'done' || countWatched.has(el)) return;
      countWatched.add(el); counter.observe(el);
    });
    watchCounts();
    // Re-scan when client components add content (filters, pagination, search results).
    const mo = new MutationObserver(() => { apply(); watchCounts(); tintButtons(); });
    mo.observe(document.querySelector('main') ?? document.body, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); counter.disconnect(); };
  }, [pathname]);
  return null;
}

