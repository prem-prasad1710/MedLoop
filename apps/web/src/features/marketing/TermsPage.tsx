import { LegalPage } from "@/features/marketing/components";

export function TermsPage() {
  return (
    <LegalPage
      title="Terms & Conditions"
      updated="28 December 2026"
      intro="These terms govern your use of MedLoop. By creating an account or using the service, you agree to them. Please read them carefully — they explain what MedLoop does, what it does not do, and the responsibilities of households, pharmacies and partners."
      sections={[
        {
          heading: "1. What MedLoop is",
          paragraphs: [
            "MedLoop is a medicine lifecycle management platform that helps households record medicines, receive expiry reminders, request collection of eligible unused or expired medicines through authorised collection partners, and order medicines from verified pharmacy partners where such services are available.",
            "MedLoop is not a licensed pharmacy, drug distributor, medical practitioner or biomedical waste operator unless the appropriate authorisations have been obtained. MedLoop does not provide medical advice, diagnosis or treatment.",
          ],
        },
        {
          heading: "2. Eligibility and accounts",
          paragraphs: [
            "You must provide accurate information when creating an account and keep your credentials secure. You are responsible for activity under your account and within your household.",
            "Self-registration creates a consumer account. Accounts for pharmacy partners, pharmacists, collection partners, delivery partners and administrators are provisioned and verified separately. A user-created account is never treated as a verified pharmacy or authorised collection partner.",
          ],
        },
        {
          heading: "3. Medicine information is not medical advice",
          paragraphs: [
            "Cabinet records, expiry categories and reminders are based solely on the information you record. A status of “within recorded expiry” does not mean a medicine is safe for you to consume. Always follow your prescription, the storage instructions on the package, and seek advice from a qualified doctor or pharmacist.",
            "The medicine scanner uses OCR as an assistant. You are responsible for reviewing and confirming all extracted details before saving. MedLoop never invents missing expiry dates or ingredient information.",
            "The Medicine Safety Knowledge Centre contains general educational material and is not a substitute for professional advice.",
          ],
        },
        {
          heading: "4. No resale, donation or redistribution",
          paragraphs: [
            "MedLoop does not permit peer-to-peer resale, donation, exchange or redistribution of household-returned medicines. Household-returned medicines are never listed for other users and never enter pharmacy stock.",
            "You must not use MedLoop to offer, sell or transfer medicines to any other person.",
          ],
        },
        {
          heading: "5. Pharmacy orders and prescriptions",
          paragraphs: [
            "Only pharmacy partners verified by MedLoop operations may fulfil medicine orders. Verified pharmacies are solely responsible for their catalogue, pricing, stock accuracy and compliance with the Drugs and Cosmetics Act, 1940, the Drugs and Cosmetics Rules, 1945 and applicable state requirements.",
            "Prescription-only medicines require a valid prescription. A registered pharmacist reviews each prescription and may approve, reject or request clarification. Orders cannot be paid for until the prescription is approved.",
            "MedLoop does not automatically substitute medicines. Price comparison information is not a recommendation to use any particular medicine.",
          ],
        },
        {
          heading: "6. Safe collection and disposal",
          paragraphs: [
            "Safe collection is available only where an authorised collection partner is available and the location is enabled. Submitting a collection request does not mean medicines have been collected or disposed of.",
            "Medicines are marked collected only after a partner confirms handover, and the final disposal outcome is recorded only after an authorised facility confirms receipt and MedLoop operations verifies the outcome. Collection eligibility rules may exclude categories such as controlled medicines or damaged packs.",
          ],
        },
        {
          heading: "7. MedLoop Impact Points",
          paragraphs: [
            "Impact Points may be earned for responsible activities such as household audits, learning activities, campaigns and verified collection outcomes. Points have no cash value, cannot be transferred, and may expire as described in the rewards section.",
            "Points are never awarded for buying medicines, consuming medicines, sharing medicines with strangers, or uploading unverified records. MedLoop may reverse points awarded in error or through abuse. Reward redemption is subject to availability and partner terms.",
          ],
        },
        {
          heading: "8. Partner obligations",
          paragraphs: [
            "Pharmacy partners must keep their licence details and stock accurate, and must not change verification information misleadingly. Collection and delivery partners must perform only the workflows authorised to them and record handovers and deliveries truthfully.",
            "MedLoop may suspend or remove partners that breach these terms, fail verification, or pose a risk to medicine safety.",
          ],
        },
        {
          heading: "9. Acceptable use",
          paragraphs: ["You agree not to misuse MedLoop, including by:"],
          bullets: [
            "Sharing prescription medicines with others or using someone else's prescription.",
            "Attempting to access another household's records or bypass prescription, verification or payment controls.",
            "Uploading malicious files or attempting to disrupt the service.",
            "Posting false information or impersonating a pharmacist, pharmacy or partner.",
          ],
        },
        {
          heading: "10. Limitation of liability",
          paragraphs: [
            "MedLoop provides the platform on an “as available” basis. To the extent permitted by law, MedLoop is not liable for the professional acts of independent pharmacies and partners, or for decisions you make about your medicines based on information you recorded. Nothing in these terms limits liability that cannot be limited by law.",
          ],
        },
        {
          heading: "11. Changes and governing law",
          paragraphs: [
            "We may update these terms as the service and regulations evolve. Material changes will be notified on this page. These terms are governed by the laws of India, and disputes are subject to the jurisdiction of the courts of Bengaluru, Karnataka.",
          ],
        },
        {
          heading: "12. Contact",
          paragraphs: ["Questions about these terms can be sent to hello@medloop.in or through our contact page."],
        },
      ]}
    />
  );
}
