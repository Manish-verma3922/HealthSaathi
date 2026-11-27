import { Link } from "react-router-dom";
import LegalPage, { Detail, Section } from "../components/legal/LegalPage";
import { LEGAL } from "../data/legal";

const RefundPolicy = () => (
  <LegalPage title="Refund & Cancellation Policy">
    <p className="mt-6 text-sm leading-7 text-slate-700">
      This policy explains when you can cancel orders, consultations, lab tests and ambulance requests on
      {LEGAL.appName}, and how refunds work.
      It is part of our <Link to="/terms" className="font-semibold text-blue-700">Terms of Service</Link>.
    </p>

    <Section title="1. Medicine orders">
      <ul className="list-disc space-y-2 pl-5">
        <li>You can cancel an order from My Orders until the pharmacy accepts it.</li>
        <li>Once the pharmacy has accepted and packed the order, it can no longer be cancelled online. Contact us if there is a problem.</li>
        <li>If the pharmacy rejects your order (for example, an item is out of stock or the prescription is not valid), the order is cancelled and any online payment is refunded in full, including the delivery fee.</li>
        <li>Online orders that are not paid within 30 minutes are cancelled automatically; no money is taken.</li>
      </ul>
    </Section>

    <Section title="2. Returns of medicines">
      <ul className="list-disc space-y-2 pl-5">
        <li>For safety, medicines cannot be returned once delivered, except when they are damaged, expired, or not what you ordered.</li>
        <li>Check the parcel when it arrives. Report damaged, expired or wrong items within 48 hours of delivery through <Link to="/contact" className="font-semibold text-blue-700">Contact us</Link>, with your order number and a photo.</li>
        <li>After the pharmacy verifies the issue, you get a replacement or a refund of the affected items.</li>
      </ul>
    </Section>

    <Section title="3. Doctor consultations">
      <ul className="list-disc space-y-2 pl-5">
        <li>Online consultation fees are paid in advance. You get a full refund if the doctor declines or cancels the appointment, or does not accept an instant (“Consult now”) request within 3 minutes.</li>
        <li>You can cancel a booked appointment from My Appointments before it starts and get a full refund of any fee paid online.</li>
        <li>You can move (reschedule) a booked appointment up to 2 times, until 1 hour before the visit, without any charge.</li>
        <li>Fees for clinic visits are paid to the doctor at the clinic and are governed by the clinic's own policy.</li>
        <li>Once a consultation is completed, its fee is not refundable.</li>
      </ul>
    </Section>

    <Section title="3A. Lab tests">
      <ul className="list-disc space-y-2 pl-5">
        <li>You can cancel a lab booking from My Lab Bookings until the sample is collected, and get a full refund of any online payment, including the home collection charge.</li>
        <li>If the lab declines your booking, it is cancelled and any online payment is refunded in full.</li>
        <li>If the lab cannot use your sample, it will offer a new collection time at no extra cost. If you do not want a new collection, you can cancel and get a full refund.</li>
        <li>Online lab bookings that are not paid within 30 minutes are cancelled automatically; no money is taken.</li>
        <li>Once the sample has been tested and the report released, the booking is not refundable. If you believe the report is wrong, contact the lab or us.</li>
      </ul>
    </Section>

    <Section title="3B. Ambulance">
      <ul className="list-disc space-y-2 pl-5">
        <li>Cancelling an ambulance request before the trip starts is free. Nothing is charged if no ambulance accepts your request.</li>
        <li>The fare is fixed before you book and paid only after the trip. Never pay more than the amount shown in the app.</li>
        <li>If you were asked to pay more than the fare shown, or were charged for a trip that did not happen, report it through the safety alert or <Link to="/contact" className="font-semibold text-blue-700">Contact us</Link> within 7 days. For online payments we refund any wrong amount; for cash, we take it up with the provider and may suspend them.</li>
      </ul>
    </Section>

    <Section title="4. How refunds are paid">
      <ul className="list-disc space-y-2 pl-5">
        <li>Refunds go back to the original payment method (UPI, card, netbanking or wallet) through Razorpay.</li>
        <li>Refunds usually reach your account within 5–7 working days after they are started; your bank may take a little longer.</li>
        <li>You can see the refund status in My Orders, My Appointments or My Lab Bookings.</li>
        <li>Cash-on-delivery orders that were not paid have nothing to refund.</li>
      </ul>
    </Section>

    <Section title="5. Need help?">
      <p>
        Write to us through the <Link to="/contact" className="font-semibold text-blue-700">Contact page</Link> or email{" "}
        <Detail value={LEGAL.contactEmail} label="Support email" />. If you are not satisfied, contact our Grievance Officer,{" "}
        <Detail value={LEGAL.grievanceOfficerName} label="Grievance Officer name" /> (<Detail value={LEGAL.grievanceOfficerEmail} label="Grievance Officer email" />).
      </p>
    </Section>
  </LegalPage>
);

export default RefundPolicy;
