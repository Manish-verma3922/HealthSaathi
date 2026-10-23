import { Link } from "react-router-dom";
import LegalPage, { Detail, Section } from "../components/legal/LegalPage";
import { LEGAL } from "../data/legal";

const Terms = () => (
  <LegalPage title="Terms of Service">
    <p className="mt-6 text-sm leading-7 text-slate-700">
      These terms are an agreement between you and <Detail value={LEGAL.companyName} label="Company name" />, which
      operates {LEGAL.appName}. By creating an account or using the service you accept these terms and our{" "}
      <Link to="/privacy" className="font-semibold text-blue-700">Privacy Policy</Link>.
    </p>

    <p className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-semibold leading-6 text-red-900">
      {LEGAL.appName} is not for emergencies. In a medical emergency call 112 or 108, or go to the nearest hospital.
    </p>

    <Section title="1. What Health Saathi is">
      <p>
        {LEGAL.appName} is a technology platform that connects patients with independent, licensed pharmacies,
        registered doctors and delivery partners. Pharmacies sell and dispense medicines, doctors provide
        consultations, and delivery partners deliver orders. We do not sell medicines or give medical advice ourselves.
      </p>
    </Section>

    <Section title="2. Your account">
      <ul className="list-disc space-y-2 pl-5">
        <li>You must be 18 or older and give true, current information.</li>
        <li>Keep your password private. You are responsible for activity on your account; tell us at once if you suspect misuse.</li>
        <li>We may suspend or close accounts that break these terms, give false information or put others at risk.</li>
      </ul>
    </Section>

    <Section title="3. Medicines and prescriptions">
      <ul className="list-disc space-y-2 pl-5">
        <li>Prescription medicines are supplied only against a valid prescription from a registered medical practitioner, which you upload when ordering.</li>
        <li>The pharmacist checks every prescription and may refuse or partly fulfil an order if the prescription is unclear, invalid or unsuitable.</li>
        <li>Narcotic, psychotropic and other medicines that cannot legally be sold online are not available.</li>
        <li>Uploading a fake or altered prescription is illegal and will lead to account closure and may be reported to authorities.</li>
        <li>Product information is provided by pharmacies. Always read the label and follow your doctor’s advice.</li>
      </ul>
    </Section>

    <Section title="4. Doctor consultations">
      <p>
        Consultations are provided by independent registered doctors, in line with the Telemedicine Practice
        Guidelines, 2020 for online visits. A doctor may decline or cancel an appointment, and may ask you to visit in
        person when an online consultation is not suitable. The doctor is responsible for the medical advice they give.
      </p>
    </Section>

    <Section title="5. Orders, prices and payment">
      <ul className="list-disc space-y-2 pl-5">
        <li>An order is confirmed only when the pharmacy accepts it. Prices and stock are set by the pharmacy.</li>
        <li>You can pay online through Razorpay or in cash on delivery. Online orders must be paid within 30 minutes or they are cancelled.</li>
        <li>For cash on delivery, please pay the exact amount shown to the delivery partner.</li>
      </ul>
    </Section>

    <Section title="6. Cancellations and refunds">
      <ul className="list-disc space-y-2 pl-5">
        <li>You can cancel an order until the pharmacy accepts it.</li>
        <li>If you cancel, or the pharmacy rejects your order, any online payment is refunded to the original payment method, usually within 5–7 working days.</li>
        <li>Medicines that have been delivered cannot be returned unless they were damaged, wrong or expired; report this within 48 hours.</li>
      </ul>
    </Section>

    <Section title="7. Delivery">
      <p>
        Delivery is available only inside our service areas. Share your 4-digit delivery code with the delivery
        partner only after you receive your order. Delivery times are estimates and can change with traffic and weather.
      </p>
    </Section>

    <Section title="8. Pharmacies, doctors and delivery partners">
      <p>
        Partners must hold and keep valid licences and registrations, follow the law and professional rules, keep
        customer data confidential and use it only to serve the order or appointment. We verify documents when a
        partner joins and may suspend partners who do not meet these standards.
      </p>
    </Section>

    <Section title="9. Things you must not do">
      <ul className="list-disc space-y-2 pl-5">
        <li>Misuse the service, try to break its security, or access other people’s data.</li>
        <li>Place fake orders or bookings, or abuse delivery partners, pharmacists or doctors.</li>
        <li>Resell medicines bought through {LEGAL.appName}.</li>
      </ul>
    </Section>

    <Section title="10. Liability">
      <p>
        We work to keep the platform accurate and available but cannot promise it will always be error-free. To the
        extent the law allows, we are not responsible for the acts of independent pharmacies, doctors or delivery
        partners, or for indirect losses. Nothing in these terms limits rights you have under the Consumer Protection
        Act, 2019.
      </p>
    </Section>

    <Section title="11. Law and disputes">
      <p>
        These terms are governed by the laws of India. Please contact our Grievance Officer first (see the Privacy
        Policy); if a dispute cannot be resolved, the courts at <Detail value={LEGAL.jurisdictionCity} label="City" /> will
        have jurisdiction.
      </p>
    </Section>

    <Section title="12. Contact">
      <p>
        <Detail value={LEGAL.companyName} label="Company name" />, <Detail value={LEGAL.address} label="Registered address" />.
        Email: <Detail value={LEGAL.contactEmail} label="Support email" />.
      </p>
    </Section>
  </LegalPage>
);

export default Terms;
