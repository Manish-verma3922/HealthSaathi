import { Link } from "react-router-dom";
import LegalPage, { Section } from "../components/legal/LegalPage";
import { LEGAL } from "../data/legal";

const ShippingPolicy = () => (
  <LegalPage title="Delivery & Shipping Policy">
    <p className="mt-6 text-sm leading-7 text-slate-700">
      Medicines ordered on {LEGAL.appName} are sold and packed by licensed partner pharmacies and delivered by our
      delivery partners. This policy explains where, how and how fast we deliver.
    </p>

    <Section title="1. Where we deliver">
      <ul className="list-disc space-y-2 pl-5">
        <li>We currently deliver in our service areas (Gorakhpur and Lucknow). The site tells you if your location is outside them.</li>
        <li>A pharmacy delivers only within its own service area, so choose a pharmacy near your delivery address.</li>
      </ul>
    </Section>

    <Section title="2. Delivery time">
      <ul className="list-disc space-y-2 pl-5">
        <li>Most orders are delivered the same day, usually within 1–3 hours of the pharmacy accepting them, depending on distance, traffic and rider availability.</li>
        <li>Orders with prescription medicines are delivered after the pharmacist approves the prescription.</li>
        <li>You can follow your order and the rider's live location from My Orders.</li>
      </ul>
    </Section>

    <Section title="3. Delivery charges">
      <ul className="list-disc space-y-2 pl-5">
        <li>A delivery fee is shown at checkout before you pay. Delivery is free when your medicines cost more than the amount shown in your cart.</li>
        <li>There are no other hidden charges.</li>
      </ul>
    </Section>

    <Section title="4. Receiving your order">
      <ul className="list-disc space-y-2 pl-5">
        <li>Share the 4-digit delivery code shown in My Orders with the rider only when you have received the parcel.</li>
        <li>For cash on delivery, please keep the exact amount ready.</li>
        <li>Check the parcel on delivery. Report damaged, expired or wrong items within 48 hours — see our <Link to="/refund-policy" className="font-semibold text-blue-700">Refund Policy</Link>.</li>
      </ul>
    </Section>

    <Section title="5. Railway station handover">
      <ul className="list-disc space-y-2 pl-5">
        <li>At pilot stations, a rider can hand your order over on the platform. Enter your train number, coach and arrival time at checkout.</li>
        <li>We do not track live train running status; if your train is late, the rider waits as long as reasonably possible and then contacts you.</li>
        <li>Handover happens on the platform, not inside the coach. If the handover cannot happen, any online payment is refunded.</li>
      </ul>
    </Section>

    <Section title="6. Lab sample collection and ambulances">
      <p>
        Home sample collection and ambulance trips are not deliveries; their rules are in our{" "}
        <Link to="/terms" className="font-semibold text-blue-700">Terms of Service</Link> and{" "}
        <Link to="/refund-policy" className="font-semibold text-blue-700">Refund Policy</Link>.
      </p>
    </Section>

    <Section title="7. Questions">
      <p>Contact us any time through the <Link to="/contact" className="font-semibold text-blue-700">Contact page</Link>.</p>
    </Section>
  </LegalPage>
);

export default ShippingPolicy;
