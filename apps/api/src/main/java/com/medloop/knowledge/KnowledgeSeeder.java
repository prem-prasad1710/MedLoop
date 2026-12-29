package com.medloop.knowledge;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Seeds the Medicine Safety Knowledge Centre with clearly labelled editorial drafts.
 * Every article is marked demo=true and expertReviewed=false until a registered pharmacist
 * reviews and signs it off. Content is general safety education and never treatment advice.
 */
@Component
@Order(1)
public class KnowledgeSeeder implements ApplicationRunner {

    private final KnowledgeArticleRepository repository;

    public KnowledgeSeeder(KnowledgeArticleRepository repository) {
        this.repository = repository;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (repository.count() > 0) {
            return;
        }
        seed("storing-medicines-safely", "Storing medicines safely at home", "Storage",
                "Where and how to keep household medicines so they stay in good condition and out of reach.",
                3,
                "Most medicine labels carry specific storage instructions. Read them first and follow them. Common examples include \"store below 25°C\", \"store in a cool, dry place\" and \"do not refrigerate\".\n\n"
                        + "Keep medicines in their original packaging. The strip, bottle and carton protect the medicine from light and moisture, and they carry the batch number, expiry date and storage instructions you may need later. Leave the desiccant sachet inside the bottle.\n\n"
                        + "Choose a dry, cool cabinet that children cannot reach or see. Bathrooms and kitchen counters near the stove are poor choices because of heat and humidity.\n\n"
                        + "Never move medicines into unlabelled containers, and never keep loose tablets without their strip.\n\n"
                        + "If a medicine looks or smells different from when you bought it — for example, discoloured tablets or a swollen strip — do not use it. Ask a pharmacist how to dispose of it safely.",
                List.of("World Health Organization — guidelines on storage of medicines",
                        "Product information leaflets supplied with the medicine",
                        "Consult a registered pharmacist for storage advice specific to your medicine"));
        seed("understanding-expiry-dates", "Understanding expiry dates", "Expiry",
                "What the expiry date on a medicine package means, and what it does not tell you.",
                3,
                "The expiry date printed on a pack is the date up to which the manufacturer guarantees the medicine's quality when it is stored as directed. It is usually printed as a month and year; the medicine is generally treated as valid until the end of that month.\n\n"
                        + "An unexpired date is not a guarantee that a medicine is safe for you to take. Whether a medicine is appropriate depends on your prescription, how it has been stored, and the condition of the pack. MedLoop's cabinet status only reflects the date you recorded.\n\n"
                        + "If a medicine has passed its recorded expiry date, do not consume it. Keep it out of reach of children and register it for safe collection where a collection partner is available.\n\n"
                        + "If the expiry date is missing or unreadable, ask a pharmacist before using the medicine. Never guess an expiry date.",
                List.of("Central Drugs Standard Control Organisation (CDSCO) — labelling requirements",
                        "Drugs and Cosmetics Rules, 1945 — labelling provisions",
                        "Product information leaflets supplied with the medicine"));
        seed("responsible-disposal", "Responsible disposal of household medicines", "Disposal",
                "Why medicines should not be thrown in the bin or flushed, and how organised collection works.",
                3,
                "Medicines thrown in household rubbish can end up in landfills, and medicines flushed down a drain can enter water systems. Keeping unused or expired medicines out of general waste is the responsible choice.\n\n"
                        + "MedLoop only arranges collection through authorised collection partners where such a route is available in your area. A collection request is not the same as disposal: items are counted as disposed only after an authorised facility confirms receipt and operations verifies the final handling outcome.\n\n"
                        + "Until a collection is scheduled, keep the medicines safely packed and out of reach of children. Keep liquids, bottles and strips in a sealed bag so nothing leaks.\n\n"
                        + "Some categories — for example controlled medicines, or damaged and leaking packs — are not accepted through standard household collection and need special handling. Contact a pharmacist or your local health facility for guidance in those cases.",
                List.of("Bio-Medical Waste Management Rules, 2016 (as amended) — applicability and authorised channels",
                        "Central Pollution Control Board guidance on bio-medical waste",
                        "Local municipal and state drug-control guidance on medicine take-back"));
        seed("prescription-safety", "Prescription safety and prescription-only medicines", "Prescriptions",
                "Why prescription medicines need a valid prescription and pharmacist review.",
                3,
                "Prescription-only medicines are meant to be dispensed against a valid prescription from a registered medical practitioner. Schedule H, H1 and X medicines carry specific requirements under the Drugs and Cosmetics Rules.\n\n"
                        + "On MedLoop, a registered pharmacist reviews every prescription before a prescription medicine order can be paid for and dispensed. The pharmacist may approve it, reject it, or ask for clarification. Orders cannot bypass this review.\n\n"
                        + "Never share prescription medicines with others or use someone else's prescription. Do not change a dose without speaking to your doctor or pharmacist.\n\n"
                        + "Keep prescriptions legible and include the doctor's details, the patient's name and the medicine details. If you are asked for clarification, a clearer photo or a fresh prescription usually resolves it quickly.",
                List.of("Drugs and Cosmetics Act, 1940 and Drugs and Cosmetics Rules, 1945 — prescription requirements",
                        "Pharmacy Council of India — professional conduct regulations",
                        "State drug-control requirements"));
        seed("organising-household-medicines", "Organising a household medicine cabinet", "Organisation",
                "Simple habits that make it easier to find medicines, notice expiry dates and avoid waste.",
                2,
                "Start with a single household cabinet and record every medicine in one place — MedLoop's My Medicines works well for this. Include the name, strength, quantity, expiry date and who in the family it was prescribed for.\n\n"
                        + "Group medicines by family member or by category, and keep a separate small box for medicines that need to be returned for safe collection.\n\n"
                        + "Review the cabinet once a month: check expiry dates, remove anything that has expired, and look for duplicates before buying more.\n\n"
                        + "Use the original boxes and keep the storage instructions readable. Do not mix tablets from different strips in one container.\n\n"
                        + "A monthly review also earns MedLoop Impact Points because it rewards responsible behaviour, not buying more medicines.",
                List.of("World Health Organization — guidance on rational use of medicines",
                        "Product information leaflets supplied with the medicine"));
        seed("common-handling-mistakes", "Common medicine handling mistakes to avoid", "Safety",
                "Everyday habits that can make medicines less safe or less effective.",
                3,
                "Using a medicine after its expiry date because the pack looks normal — expiry dates matter even when the tablet looks the same.\n\n"
                        + "Keeping medicines in the bathroom or on a sunny windowsill, where heat and moisture can affect quality.\n\n"
                        + "Removing tablets from their strip or bottle and mixing them together without labels.\n\n"
                        + "Sharing leftover antibiotics or prescription medicines with friends or family. Never share prescription medicines, and never buy medicines for a new illness without consulting a qualified doctor or pharmacist.\n\n"
                        + "Throwing unused medicines in the bin or flushing them. Register them for safe collection where an authorised partner is available.\n\n"
                        + "Buying large packs \"to save money\" when you are unlikely to finish them — surplus medicine is the main source of household waste.",
                List.of("World Health Organization — antibiotic stewardship and rational use guidance",
                        "Central Drugs Standard Control Organisation (CDSCO) public advisories"));
    }

    private void seed(String slug, String title, String category, String summary, int readMinutes, String body,
                      List<String> sources) {
        KnowledgeArticle a = new KnowledgeArticle();
        a.setSlug(slug);
        a.setTitle(title);
        a.setCategory(category);
        a.setSummary(summary);
        a.setReadMinutes(readMinutes);
        a.setBody(body);
        a.setSources(sources);
        a.setExpertReviewed(false);
        a.setDemo(true);
        a.setDisplayOrder((int) repository.count() + 1);
        repository.save(a);
    }
}
