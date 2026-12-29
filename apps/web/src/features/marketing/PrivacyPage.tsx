import { LegalPage } from "@/features/marketing/components";

export function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      updated="28 December 2026"
      intro="This policy explains what information MedLoop collects, why we collect it, how it is protected, and the choices you have. MedLoop handles health-related information with care. We collect only what the service needs."
      sections={[
        {
          heading: "1. Information we collect",
          paragraphs: ["We collect information you provide directly and information generated as you use MedLoop:"],
          bullets: [
            "Account details: name, email address, mobile number, and a hashed password.",
            "Household information: household name, membership roles, and family member invitations.",
            "Medicine cabinet records: medicine names, strengths, batch numbers, quantities, expiry dates, storage notes and categories you record.",
            "Collection information: items registered, condition, pickup address, and handover/outcome timeline.",
            "Pharmacy order information: delivery address, cart items, prescriptions you upload, and order status.",
            "Activity: notifications, Impact Points ledger, consents, and support messages.",
          ],
        },
        {
          heading: "2. How we use your information",
          paragraphs: [
            "We use your information to operate MedLoop: to store your household cabinet, send expiry reminders you have opted into, process collection requests through authorised partners, enable approved pharmacy partners to fulfil your orders, administer Impact Points, prevent fraud and abuse, and meet legal obligations.",
            "We do not sell your personal data. We do not use medicine cabinet data for advertising.",
          ],
        },
        {
          heading: "3. Consent and family sharing",
          paragraphs: [
            "Household sharing is permission-based. You can invite family members with Admin, Member or Viewer roles, and you can record your consent to family sharing with a specific scope at any time.",
            "If you are a member of a household, members with access to that household can see the medicines recorded in it. Your individual privacy is protected through household permissions and explicit consent. You can withdraw consent and leave a household — contact us if you need help.",
          ],
        },
        {
          heading: "4. Prescription privacy",
          paragraphs: [
            "Prescription files are stored in private storage — never in a publicly accessible location — and are served only over authenticated, non-cached connections. Access is limited to you (the uploader), the reviewing registered pharmacist at the pharmacy you ordered from, and authorised operations administrators for support and audit purposes.",
            "Access to prescription files is logged in the audit trail. Prescription images are never used to train models.",
          ],
        },
        {
          heading: "5. Sharing with partners",
          paragraphs: [
            "When you request a collection, the assigned authorised collection partner receives the information needed to complete the pickup: items, quantities, condition, pickup address and contact details. When you place a pharmacy order, the pharmacy receives your order details and delivery address, and the delivery partner receives the pickup and drop details needed to deliver it.",
            "Service providers that host or operate parts of MedLoop (for example cloud infrastructure, email, SMS or payment providers) process data only on our instructions and under contract.",
          ],
        },
        {
          heading: "6. Security",
          paragraphs: [
            "We use industry-standard safeguards including password hashing, token-based authentication with rotation, role-based and resource-level authorisation, rate limiting on authentication endpoints, private file storage, audit logging of sensitive operations, and encryption in transit.",
            "No system is perfectly secure. If you believe your account has been compromised, contact privacy@medloop.in immediately.",
          ],
        },
        {
          heading: "7. Retention and deletion",
          paragraphs: [
            "We keep account and cabinet data while your account is active. Collection, order, payment and audit records may be retained for longer where required for legal, regulatory or dispute-resolution purposes. You may request deletion of your account and associated personal data.",
          ],
        },
        {
          heading: "8. Your rights",
          paragraphs: ["Subject to applicable data protection law, including India's Digital Personal Data Protection Act, 2023, you may:"],
          bullets: [
            "Access a copy of the personal data we hold about you.",
            "Correct inaccurate or incomplete information.",
            "Withdraw consent for optional processing such as expiry reminders or family sharing.",
            "Request erasure of your data where there is no legal reason for us to keep it.",
            "Nominate a representative to exercise your rights in the event of death or incapacity.",
            "Raise a complaint with the relevant Data Protection Board.",
          ],
        },
        {
          heading: "9. Cookies and local storage",
          paragraphs: [
            "MedLoop uses browser local storage to keep you signed in, remember your theme preference and hold your shopping cart. We do not use third-party advertising cookies.",
          ],
        },
        {
          heading: "10. Changes to this policy",
          paragraphs: [
            "We will update this policy when our practices change and will place a clear notice on this page. Material changes affecting your rights will be communicated directly where appropriate.",
          ],
        },
        {
          heading: "11. Contact",
          paragraphs: [
            "For privacy questions or requests, contact privacy@medloop.in or write to us through the contact page. We aim to respond within 30 days.",
          ],
        },
      ]}
    />
  );
}
