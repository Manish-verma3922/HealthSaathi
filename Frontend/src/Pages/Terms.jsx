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
      In a medical emergency, call 108 (ambulance) or 112 (emergency) first, or go to the nearest hospital. Ambulance
      booking on {LEGAL.appName} depends on a partner ambulance being free nearby and is not a replacement for these
      government emergency services.
    </p>

    <Section title="1. What Health Saathi is">
      <p>
        {LEGAL.appName} is a technology platform that connects patients with independent, licensed pharmacies,
        registered doctors, diagnostic labs, private ambulance providers and delivery partners. Pharmacies sell and
        dispense medicines, doctors provide consultations, labs collect samples and issue reports, ambulance providers
        transport patients, and delivery partners deliver orders. We do not sell medicines, run labs or ambulances, or
        give medical advice ourselves.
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

    <Section title="4A. Lab tests">
      <ul className="list-disc space-y-2 pl-5">
        <li>Tests are performed by independent labs that we verify before listing. Each lab sets its own prices.</li>
        <li>A booking is confirmed only when the lab confirms it. Follow the fasting and preparation instructions shown; if you do not, results may be wrong or the sample may have to be taken again.</li>
        <li>Reports are verified and released by the lab's pathologist. The lab is responsible for the accuracy of the report. Discuss your results with a doctor; test information on {LEGAL.appName} is general guidance, not a diagnosis.</li>
        <li>For home collection, be available at the booked time and address. The collector's name and number are shown in the app; do not give samples to anyone else.</li>
      </ul>
    </Section>

    <Section title="4B. Ambulance">
      <ul className="list-disc space-y-2 pl-5">
        <li>Ambulances are owned and run by independent private providers. Before an ambulance can take requests, we check its RC, insurance and fitness certificate and the driver's licence, police verification and photo. This checking reduces risk but cannot remove it.</li>
        <li>Your request goes to the nearest free, verified ambulance. We cannot promise that one will be available or how fast it will arrive; if none accepts, call 108 or 112.</li>
        <li>Before boarding, check that the number plate matches the one shown in the app. Give your 4-digit pickup code only to that crew; the trip cannot start without it.</li>
        <li>The fare is fixed by {LEGAL.appName} before you book and shown in the app. The crew must not ask for more. Report any demand for extra money with the in-app safety alert.</li>
        <li>Raising false SOS or ambulance requests, or misusing a tracking link, is not allowed and may be reported to authorities.</li>
        <li>The crew provides transport and the care their ambulance type allows. Treatment decisions are made by the hospital and its doctors.</li>
      </ul>
    </Section>

    <Section title="5. Orders, prices and payment">
      <ul className="list-disc space-y-2 pl-5">
        <li>An order is confirmed only when the pharmacy accepts it. Prices and stock are set by the pharmacy.</li>
        <li>You can pay online through Razorpay or in cash on delivery. Online orders must be paid within 30 minutes or they are cancelled.</li>
        <li>For cash on delivery, please pay the exact amount shown to the delivery partner.</li>
        <li>Lab tests can be paid online when booking or at the time of collection or lab visit. Online lab bookings must be paid within 30 minutes or they are cancelled.</li>
        <li>Ambulance fares are paid after the trip, in cash to the crew or online in the app.</li>
      </ul>
    </Section>

    <Section title="6. Cancellations and refunds">
      <ul className="list-disc space-y-2 pl-5">
        <li>You can cancel an order until the pharmacy accepts it.</li>
        <li>If you cancel, or the pharmacy rejects your order, any online payment is refunded to the original payment method, usually within 5–7 working days.</li>
        <li>Medicines that have been delivered cannot be returned unless they were damaged, wrong or expired; report this within 48 hours.</li>
        <li>Refunds for consultations, lab tests and ambulance trips follow our <Link to="/refund-policy" className="font-semibold text-blue-700">Refund &amp; Cancellation Policy</Link>.</li>
      </ul>
    </Section>

    <Section title="7. Delivery">
      <p>
        Delivery is available only inside our service areas. Share your 4-digit delivery code with the delivery
        partner only after you receive your order. Delivery times are estimates and can change with traffic and weather.
      </p>
    </Section>

    <Section title="8. Pharmacies, doctors, labs, ambulance providers and delivery partners">
      <ul className="list-disc space-y-2 pl-5">
        <li>Partners must hold and keep valid licences, registrations and vehicle papers, follow the law and professional rules, keep customer data confidential and use it only to serve the order, appointment, test or trip.</li>
        <li>We verify documents when a partner joins. Ambulance providers must have every ambulance and every driver checked; changing the driver or a document sends the ambulance back for a fresh check before it can take patients again.</li>
        <li>Labs may release only reports that their pathologist has verified. Ambulance crews must charge only the fare shown in the app, keep location sharing on during trips and start a trip only with the patient's pickup code.</li>
        <li>We may suspend or remove partners who do not meet these standards, who often cancel accepted trips, or about whom we receive credible safety complaints.</li>
      </ul>
    </Section>

    <Section title="9. Things you must not do">
      <ul className="list-disc space-y-2 pl-5">
        <li>Misuse the service, try to break its security, or access other people’s data.</li>
        <li>Place fake orders or bookings, raise false SOS or ambulance requests, or abuse delivery partners, pharmacists, doctors, lab staff or ambulance crews.</li>
        <li>Add someone else as a family member, or share their health details, without their permission.</li>
        <li>Resell medicines bought through {LEGAL.appName}.</li>
      </ul>
    </Section>

    <Section title="10. Liability">
      <p>
        We work to keep the platform accurate and available but cannot promise it will always be error-free. To the
        extent the law allows, we are not responsible for the acts of independent pharmacies, doctors, labs,
        ambulance providers or delivery partners, or for indirect losses. Nothing in these terms limits rights you have under the Consumer Protection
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
