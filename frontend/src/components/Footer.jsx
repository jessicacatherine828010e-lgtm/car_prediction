import { useState } from "react";
import { Link } from "react-router-dom";
import { BRAND, CONTACT_EMAIL } from "../config.js";
import { Logo } from "./Navbar.jsx";

export default function Footer() {
  const [form, setForm] = useState({ name: "", message: "" });
  const [sent, setSent] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = (e) => {
    e.preventDefault();
    const subject = encodeURIComponent(`${BRAND}: message from ${form.name || "a visitor"}`);
    const body = encodeURIComponent(form.message);
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
    setSent(true);
  };

  return (
    <footer id="contact" className="mt-24 border-t border-white/10 bg-navy-900/60">
      <div className="section grid gap-12 py-14 md:grid-cols-[1.2fr_.8fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
            Used-car price estimates from a machine-learning model trained on real listings. Built with React, Flask and scikit-learn.
          </p>
        </div>
        <div>
          <h3 className="text-sm font-semibold">Explore</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-400">
            {[["/analytics", "Dataset analytics"], ["/predict", "Predict a price"], ["/performance", "Model performance"], ["/about", "About and methodology"]].map(([to, l]) => (
              <li key={to}><Link className="transition hover:text-cyan2" to={to}>{l}</Link></li>
            ))}
          </ul>
        </div>
        <form onSubmit={submit} className="space-y-3">
          <h3 className="text-sm font-semibold">Contact</h3>
          <input className="field !py-2.5 text-sm" placeholder="Your name" value={form.name} onChange={set("name")} aria-label="Your name" />
          <textarea className="field !py-2.5 text-sm" rows={3} placeholder="Your message" required value={form.message} onChange={set("message")} aria-label="Your message" />
          <button className="btn-ghost !py-2.5 text-sm" type="submit">Send by email</button>
          {sent && <p className="text-xs text-slate-400" role="status">Your email app should open with the message ready to send.</p>}
        </form>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-slate-500">
        Estimates are for guidance only and are not guaranteed market prices.
      </div>
    </footer>
  );
}
