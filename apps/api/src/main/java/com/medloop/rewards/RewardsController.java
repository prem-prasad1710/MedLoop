package com.medloop.rewards;

import com.medloop.common.PageResponse;
import com.medloop.rewards.RewardsDtos.BalanceDto;
import com.medloop.rewards.RewardsDtos.CatalogueItemDto;
import com.medloop.rewards.RewardsDtos.LedgerEntryDto;
import com.medloop.rewards.RewardsDtos.RedeemRequest;
import com.medloop.rewards.RewardsDtos.RedeemResponse;
import com.medloop.rewards.RewardsDtos.RedemptionDto;
import com.medloop.security.SecurityUtils;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/rewards")
public class RewardsController {

    private final RewardsService rewardsService;

    public RewardsController(RewardsService rewardsService) {
        this.rewardsService = rewardsService;
    }

    @GetMapping("/balance")
    public BalanceDto balance() {
        return rewardsService.balance(SecurityUtils.currentUserId());
    }

    @GetMapping("/transactions")
    public PageResponse<LedgerEntryDto> transactions(@RequestParam(defaultValue = "0") int page,
                                                     @RequestParam(defaultValue = "20") int size) {
        return rewardsService.transactions(SecurityUtils.currentUserId(), page, size);
    }

    @GetMapping("/catalogue")
    public List<CatalogueItemDto> catalogue() {
        return rewardsService.catalogue();
    }

    @PostMapping("/redeem")
    public RedeemResponse redeem(@Valid @RequestBody RedeemRequest request,
                                 @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey) {
        return rewardsService.redeem(SecurityUtils.currentUserId(), request.rewardId(), idempotencyKey);
    }

    @GetMapping("/redemptions")
    public List<RedemptionDto> redemptions() {
        return rewardsService.redemptions(SecurityUtils.currentUserId());
    }
}
