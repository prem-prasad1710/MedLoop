package com.medloop.disposal;

import com.medloop.medicines.MedicineCategory;
import com.medloop.medicines.MedicineCondition;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

/**
 * Seeds baseline collection eligibility rules (state "DEFAULT") when none exist.
 * These are demo-safe defaults: they must be reviewed against state pollution-control and
 * drug-control guidance before any real collection programme goes live.
 */
@Component
@Order(0)
public class DisposalRuleSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DisposalRuleSeeder.class);

    private final DisposalRuleRepository repository;

    public DisposalRuleSeeder(DisposalRuleRepository repository) {
        this.repository = repository;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (repository.count() > 0) {
            return;
        }
        DisposalRule defaultRule = new DisposalRule();
        defaultRule.setState(DisposalRule.DEFAULT_STATE);
        defaultRule.setCategory(null);
        defaultRule.setEligible(true);
        defaultRule.setHandling("STANDARD");
        defaultRule.setExcludedConditions(new ArrayList<>(List.of(MedicineCondition.DAMAGED)));
        defaultRule.setNotes("Damaged or leaking packs are not accepted through standard collection — contact a pharmacist for guidance.");
        defaultRule.setSourceNote("Baseline rule pending review against state pollution-control guidance.");
        repository.save(defaultRule);

        DisposalRule controlledRule = new DisposalRule();
        controlledRule.setState(DisposalRule.DEFAULT_STATE);
        controlledRule.setCategory(MedicineCategory.CONTROLLED);
        controlledRule.setEligible(false);
        controlledRule.setHandling("NOT_ACCEPTED");
        controlledRule.setNotes("Controlled medicines are not accepted through standard household collection. Contact the pharmacy or a hospital take-back point.");
        controlledRule.setSourceNote("Controlled-substance handling requires a licensed route.");
        repository.save(controlledRule);
        log.info("Seeded {} baseline disposal rules", repository.count());
    }
}
