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
        <li><strong>Profile details by role:</strong> address and date of birth for patients; registration number, qualifications and clinic details for doctors; drug licence, GST and store address for pharmacies; driving licence and vehicle details for delivery partners; lab registration, NABL certificate and pathologist's name for diagnostic labs; and for ambulance providers, the agency details, each ambulance's RC, insurance, fitness certificate and permit, and the driver's name, mobile number, driving licence, police verification and photo.</li>
        <li><strong>Family members:</strong> the name, relation, date of birth, mobile number and health details of family members you add so you can book care for them. Please add someone only if they (or, for a child, their guardian) agree.</li>
        <li><strong>Health information:</strong> prescriptions you upload, medicines you order, appointment requests, the reason for a visit you share, advice a doctor records, health records you save (blood group, allergies, conditions, medicines and reports), lab tests you book and the lab reports released to you. This is sensitive and is handled with extra care.</li>
        <li><strong>Ambulance trips:</strong> the pickup point and destination, the mobile number the crew should call, notes for the crew, the trip's progress and fare, and any safety alert raised during the trip.</li>
        <li><strong>AI assistant conversations:</strong> what you tell the AI health assistant and the guidance it gives. Signed-in patients can delete a conversation at any time. Answers are normally produced by our own model on our servers. If we switch on an external AI provider (Anthropic), your message is sent to it to generate the answer, after phone numbers and emails are removed.</li>
        <li><strong>Location:</strong> the delivery, sample-collection or ambulance pickup location you set or allow your device to share. Delivery partners and ambulance crews share their live location while they are online so you can track them.</li>
        <li><strong>Orders and payments:</strong> items, amounts, delivery details and payment status for medicines, consultations, lab tests and ambulance fares. Card, UPI and bank details are entered with our payment partner Razorpay; we do not see or store them.</li>
        <li><strong>Technical data:</strong> basic request logs (time, page, response status) used to keep the service secure and working. We do not log your search terms or coordinates.</li>
      </ul>
    </Section>

    <Section title="2. Why we use it">
      <ul className="list-disc space-y-2 pl-5">
        <li>To create and secure your account and verify doctors, pharmacies and delivery partners.</li>
        <li>To show pharmacies and doctors that serve your area, process orders and appointments, deliver medicines and let you track them.</li>
        <li>To let a pharmacist check your prescription before dispensing prescription medicines.</li>
        <li>To book lab tests, arrange sample collection and deliver your lab report to you (and, if you allow it, to your doctors).</li>
        <li>To send the nearest verified ambulance, show you and the people you share a link with where it is, and check that the right crew meets the right patient (the 4-digit pickup code).</li>
        <li>To verify that labs and private ambulances, and their drivers, are licensed and safe before they can serve patients, and to act on safety alerts.</li>
        <li>To improve the AI health assistant: after a consultation is completed, it learns from the doctor's diagnosis, prescription and advice in anonymised form (no names, contact details or full chats are kept), and a pattern is used for other patients only once several doctors agree or an admin approves it.</li>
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
        <li><strong>The doctor</strong> you book sees your name, mobile number and the reason for the visit you share. During a confirmed consultation they can also see the health details in your health records, and only those lab reports you chose to share with doctors (you can stop sharing any time).</li>
        <li><strong>The lab</strong> you book sees your name, mobile number, the tests, the slot and, for home collection, your address. Its sample collector sees your address and mobile number for that visit.</li>
        <li><strong>The ambulance crew</strong> that accepts your request sees the patient's name, the mobile number you gave, the pickup point, destination and your note. Your blood group, allergies, conditions and medicines are shown to that crew only if you tick the consent box, and only while that trip is in progress.</li>
        <li><strong>People you share a tracking link with</strong> can see, without signing in, the ambulance on a map, its number plate, the driver's first name, the trip's progress and the patient's first name. They cannot see your phone number, pickup code or health details. The link stops working 2 hours after the trip ends, or at once if you turn it off.</li>
        <li><strong>Service providers</strong> that run parts of the service for us: our database host, Razorpay (payments), Resend (email), your browser's push-notification service, and OpenStreetMap-based services that turn coordinates into addresses, calculate routes and list nearby hospitals (they receive coordinates, not your name).</li>
        <li><strong>Authorities,</strong> when required by law or to protect someone’s safety.</li>
      </ul>
    </Section>

    <Section title="4. How long we keep it">
      <p>
        We keep account data while your account is active. Order, payment and prescription records are kept for
        as long as tax, drug and consumer-protection laws require. In-app notifications are deleted automatically
        after 90 days. Lab reports stay in your account until you ask us to delete them, subject to the lab's own
        legal duty to keep records. Ambulance tracking links stop working 2 hours after the trip. Partner documents
        (licences, vehicle papers, police verification) are kept while the partner is active and for as long as the
        law requires afterwards. When data is no longer needed, we delete or anonymise it.
      </p>
    </Section>

    <Section title="5. How we protect it">
      <p>
        Passwords are stored as one-way hashes, connections are encrypted, and access is limited by role: for
        example, a prescription can be opened only by you, the pharmacy that received your order, and our
        administrators; a lab report only by you, the lab that issued it and the doctors you allowed; and partner
        documents only by our verification team. Every time a doctor, pharmacy or administrator opens your health
        data, it is recorded, and you can see that list under Health Records → Who viewed my data. Sign-in sessions
        expire on their own, and you can sign out on all devices from My Profile. No system is perfectly secure; if a breach affects you, we will inform you and the Data
        Protection Board as the law requires.
      </p>
    </Section>

    <Section title="6. Your rights">
      <p>
        You can see and correct most of your data on the My Profile page, and delete your account yourself there
        (My Profile → Account and privacy → Delete my account): your profile, health records, uploaded
        prescriptions and family members are erased at once, and records the law requires us to keep (invoices,
        doctors' consultation notes) are kept without your name. You may also ask us to give you a summary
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
