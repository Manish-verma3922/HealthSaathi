import {
  Clock3,
  HelpCircle,
  Mail,
  MapPin,
  MessageSquareText,
  Phone,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import PageHeader from "../components/PageHeader";
import ContactForm from "../components/contact/ContactForm";
import { Detail } from "../components/legal/LegalPage";
import { LEGAL, SUPPORT_HOURS } from "../data/legal";

const InfoCard = ({ icon: Icon, title, children, tone = "from-indigo-500 to-blue-600" }) => (
  <div className="flex gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${tone} text-white shadow-md`}><Icon size={20} /></span>
    <div className="min-w-0 text-sm">
      <p className="font-bold text-slate-950">{title}</p>
      <div className="mt-1 leading-6 text-slate-600">{children}</div>
    </div>
  </div>
);

const Contact = () => {
  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <PageHeader
          icon={MessageSquareText}
          eyebrow="We're here to help"
          title="Contact us"
          subtitle="Questions about an order, a consultation or a refund? Write to us and our support team will reply by email."
          actions={<Link to="/help" className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-slate-950 shadow-lg transition hover:-translate-y-0.5"><HelpCircle size={16} /> Help Center</Link>}
        />

        <p className="mt-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-900">
          <ShieldAlert size={20} className="mt-0.5 shrink-0" />
          Medical emergency? Do not wait for a reply — call 112 or 108, or go to the nearest hospital.
        </p>

        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-900/5 sm:p-8">
            <ContactForm />
          </section>

          <aside className="space-y-4">
            <InfoCard icon={Mail} title="Email">
              {LEGAL.contactEmail ? <a href={`mailto:${LEGAL.contactEmail}`} className="font-semibold text-indigo-700">{LEGAL.contactEmail}</a> : <Detail value="" label="Support email" />}
            </InfoCard>
            <InfoCard icon={Phone} title="Phone / WhatsApp" tone="from-emerald-500 to-teal-600">
              {LEGAL.supportPhone ? <a href={`tel:${LEGAL.supportPhone}`} className="font-semibold text-indigo-700">{LEGAL.supportPhone}</a> : <Detail value="" label="Support phone" />}
            </InfoCard>
            <InfoCard icon={Clock3} title="Support hours" tone="from-amber-400 to-orange-500">{SUPPORT_HOURS}</InfoCard>
            <InfoCard icon={MapPin} title="Registered office" tone="from-pink-500 to-fuchsia-600">
              <Detail value={LEGAL.companyName} label="Company name" />
              <br />
              <Detail value={LEGAL.address} label="Office address" />
            </InfoCard>
            <InfoCard icon={UserCheck} title="Grievance Officer" tone="from-violet-500 to-indigo-600">
              <Detail value={LEGAL.grievanceOfficerName} label="Grievance Officer name" />
              <br />
              {LEGAL.grievanceOfficerEmail ? <a href={`mailto:${LEGAL.grievanceOfficerEmail}`} className="font-semibold text-indigo-700">{LEGAL.grievanceOfficerEmail}</a> : <Detail value="" label="Grievance Officer email" />}
              <p className="mt-1 text-xs text-slate-500">Complaints are acknowledged within 48 hours and resolved within 15 days, as required by the IT Rules, 2021 and the Consumer Protection (E-Commerce) Rules, 2020.</p>
            </InfoCard>
          </aside>
        </div>
      </main>
    </div>
  );
};

export default Contact;
