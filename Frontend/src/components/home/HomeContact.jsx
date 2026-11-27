import { Clock3, Mail, ShieldAlert } from "lucide-react";
import ContactForm from "../contact/ContactForm";
import { SUPPORT_HOURS } from "../../data/legal";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";

// "Have a question?" — the contact form on the home page.
const HomeContact = () => (
  <section id="contact" className="relative overflow-hidden bg-gradient-to-b from-indigo-50/60 to-white py-16 sm:py-24">
    <div className="absolute -left-24 top-16 h-80 w-80 rounded-full bg-indigo-200/40 blur-3xl animate-blob" aria-hidden="true" />
    <div className="absolute -right-24 bottom-10 h-80 w-80 rounded-full bg-cyan-200/40 blur-3xl animate-blob [animation-delay:-7s]" aria-hidden="true" />
    <div className="relative mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:items-start lg:px-8">
      <Reveal>
        <SectionHeading
          align="left"
          eyebrow="Contact us"
          title="Have a question?"
          highlight="Write to us."
          subtitle="Questions about an order, a consultation, a refund or partnering with us — our support team replies by email."
        />
        <ul className="mt-8 space-y-4 text-sm">
          <li className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 text-white shadow-md"><Mail size={18} /></span>
            <span><strong className="block text-slate-900">Reply by email</strong><span className="text-slate-600">Usually within one working day.</span></span>
          </li>
          <li className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-md"><Clock3 size={18} /></span>
            <span><strong className="block text-slate-900">Support hours</strong><span className="text-slate-600">{SUPPORT_HOURS}</span></span>
          </li>
          <li className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-3">
            <ShieldAlert size={20} className="mt-0.5 shrink-0 text-red-700" />
            <span className="font-semibold text-red-900">Medical emergency? Don't wait for a reply — call 112 or 108.</span>
          </li>
        </ul>
      </Reveal>

      <Reveal delay={120}>
        <div className="rounded-[2rem] border border-white bg-white/90 p-6 shadow-2xl shadow-indigo-900/10 backdrop-blur sm:p-8">
          <ContactForm />
        </div>
      </Reveal>
    </div>
  </section>
);

export default HomeContact;
