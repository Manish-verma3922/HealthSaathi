import LegalPage, { Detail, Section } from "../components/legal/LegalPage";
import { LEGAL } from "../data/legal";

const Privacy = () => (
  <LegalPage title="Privacy Policy">
    <p className="mt-6 text-sm leading-7 text-slate-700">
      {LEGAL.appName} is operated by <Detail value={LEGAL.companyName} label="Company name" /> (“we”, “us”).
      This policy explains what personal data we collect when you use the {LEGAL.appName} website, why we
      collect it, who we share it with and the choices you have. We process personal data under the Digital
      Personal Data Protection Act, 2023 and other applicable Indian law.
    </p>

    <Section title="1. Data we collect">
      <ul className="list-disc space-y-2 pl-5">
        <li><strong>Account details:</strong> name, email, mobile number, password (stored only as a secure hash) and profile photo.</li>
        <li><strong>Profile details by role:</strong> address and date of birth for patients; registration number, qualifications and clinic details for doctors; drug licence, GST and store address for pharmacies; driving licence and vehicle details for delivery partners.</li>
        <li><strong>Health information:</strong> prescriptions you upload, medicines you order, appointment requests, the reason for a visit you share, and advice a doctor records. This is sensitive and is handled with extra care.</li>
        <li><strong>Location:</strong> the delivery location you set or allow your device to share. Delivery partners share their live location while online so customers can track deliveries.</li>
        <li><strong>Orders and payments:</strong> items, amounts, delivery details and payment status. Card, UPI and bank details are entered with our payment partner Razorpay; we do not see or store them.</li>
        <li><strong>Technical data:</strong> basic request logs (time, page, response status) used to keep the service secure and working. We do not log your search terms or coordinates.</li>
      </ul>
    </Section>

    <Section title="2. Why we use it">
      <ul className="list-disc space-y-2 pl-5">
        <li>To create and secure your account and verify doctors, pharmacies and delivery partners.</li>
        <li>To show pharmacies and doctors that serve your area, process orders and appointments, deliver medicines and let you track them.</li>
        <li>To let a pharmacist check your prescription before dispensing prescription medicines.</li>
        <li>To take payments, issue refunds and keep records required by law.</li>
        <li>To send service messages such as order updates, appointment confirmations and password-reset emails.</li>
        <li>To prevent fraud and misuse and to resolve disputes.</li>
      </ul>
      <p>We rely on your consent, which you give when you create an account, and on legitimate uses permitted by law. We do not sell your personal data or use your health information for advertising.</p>
    </Section>

    <Section title="3. Who we share it with">
      <ul className="list-disc space-y-2 pl-5">
        <li><strong>The pharmacy</strong> fulfilling your order sees your name, mobile number, delivery address, the items and, for prescription medicines, your prescription.</li>
        <li><strong>The delivery partner</strong> sees your name, mobile number and delivery location for an order assigned to them.</li>
        <li><strong>The doctor</strong> you book sees your name, mobile number and the reason for the visit you share.</li>
        <li><strong>Service providers</strong> that run parts of the service for us: our database host, Razorpay (payments), Resend (email), and OpenStreetMap-based services that turn coordinates into addresses and calculate routes (they receive coordinates, not your name).</li>
        <li><strong>Authorities,</strong> when required by law or to protect someone’s safety.</li>
      </ul>
    </Section>

    <Section title="4. How long we keep it">
      <p>
        We keep account data while your account is active. Order, payment and prescription records are kept for
        as long as tax, drug and consumer-protection laws require. In-app notifications are deleted automatically
        after 90 days. When data is no longer needed, we delete or anonymise it.
      </p>
    </Section>

    <Section title="5. How we protect it">
      <p>
        Passwords are stored as one-way hashes, connections are encrypted, and access is limited by role: for
        example, a prescription can be opened only by you, the pharmacy that received your order, and our
        administrators. No system is perfectly secure; if a breach affects you, we will inform you and the Data
        Protection Board as the law requires.
      </p>
    </Section>

    <Section title="6. Your rights">
      <p>
        You can see and correct most of your data on the My Profile page. You may also ask us to give you a summary
        of your data, correct or erase it, withdraw consent, or nominate someone to act for you, by writing to the
        Grievance Officer below. Withdrawing consent or erasing data may mean we can no longer provide the service,
        and some records must be kept by law.
      </p>
    </Section>

    <Section title="7. Children">
      <p>Accounts are for people aged 18 or over. A parent or guardian should order medicines or book appointments for a child.</p>
    </Section>

    <Section title="8. Grievance Officer and contact">
      <p>
        Grievance Officer: <Detail value={LEGAL.grievanceOfficerName} label="Name" />,{" "}
        <Detail value={LEGAL.grievanceOfficerEmail} label="Email" />. We aim to acknowledge complaints within
        24 hours and resolve them within 15 days. General questions:{" "}
        <Detail value={LEGAL.contactEmail} label="Support email" />. Postal address:{" "}
        <Detail value={LEGAL.address} label="Registered address" />.
      </p>
      <p>If you are not satisfied with our answer, you may complain to the Data Protection Board of India.</p>
    </Section>

    <Section title="9. Changes">
      <p>We will post any changes here with a new date, and ask you to accept important changes before you continue using the service.</p>
    </Section>
  </LegalPage>
);

export default Privacy;
