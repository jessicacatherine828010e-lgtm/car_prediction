import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { BRAND } from "../config.js";

const LINKS = [
  { to: "/", label: "Home", end: true },
  { to: "/analytics", label: "Analytics" },
  { to: "/predict", label: "Predict" },
  { to: "/performance", label: "Model performance" },
  { to: "/about", label: "About" },
];

export function Logo() {
  return (
    <span className="flex items-center gap-2.5 font-display text-lg font-bold text-white">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-electric to-cyan2 shadow-glow">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="#04101f" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M3 15v-2a2 2 0 0 1 2-2l2-4h10l2 4a2 2 0 0 1 2 2v2" /><circle cx="7.5" cy="16.5" r="1.8" /><circle cx="16.5" cy="16.5" r="1.8" />
        </svg>
      </span>
      {BRAND}
    </span>
  );
}

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  const link = ({ isActive }) =>
    `rounded-lg px-3.5 py-2 text-sm font-medium transition ${isActive ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"}`;

  return (
    <header className={`sticky top-0 z-50 transition ${scrolled || open ? "border-b border-white/10 bg-ink/80 backdrop-blur-xl" : "border-b border-transparent"}`}>
      <nav className="section flex h-16 items-center justify-between" aria-label="Main">
        <Link to="/" aria-label={`${BRAND} home`}><Logo /></Link>
        <div className="hidden items-center gap-1 md:flex">
          {LINKS.map((l) => <NavLink key={l.to} to={l.to} end={l.end} className={link}>{l.label}</NavLink>)}
          <Link to="/predict" className="btn-primary ml-3 !px-4 !py-2 text-sm">Predict car price</Link>
        </div>
        <button className="grid h-10 w-10 place-items-center rounded-lg border border-white/10 md:hidden" onClick={() => setOpen(!open)}
          aria-expanded={open} aria-label={open ? "Close menu" : "Open menu"}>
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </nav>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden md:hidden">
            <div className="section flex flex-col gap-1 pb-4">
              {LINKS.map((l) => <NavLink key={l.to} to={l.to} end={l.end} className={link}>{l.label}</NavLink>)}
              <Link to="/predict" className="btn-primary mt-2">Predict car price</Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
