package com.medloop.households;

import com.medloop.households.HouseholdDtos.AddMemberRequest;
import com.medloop.households.HouseholdDtos.ConsentDto;
import com.medloop.households.HouseholdDtos.ConsentRequest;
import com.medloop.households.HouseholdDtos.CreateHouseholdRequest;
import com.medloop.households.HouseholdDtos.HouseholdDto;
import com.medloop.medicines.MedicineDtos.MedicineDto;
import com.medloop.medicines.MedicineService;
import com.medloop.security.SecurityUtils;
import com.medloop.users.User;
import com.medloop.users.UserService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/households")
public class HouseholdController {

    private final HouseholdService householdService;
    private final UserService userService;
    private final MedicineService medicineService;

    public HouseholdController(HouseholdService householdService, UserService userService,
                               MedicineService medicineService) {
        this.householdService = householdService;
        this.userService = userService;
        this.medicineService = medicineService;
    }

    @GetMapping
    public List<HouseholdDto> list() {
        User user = userService.currentUser();
        return householdService.listMine(user);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public HouseholdDto create(@Valid @RequestBody CreateHouseholdRequest request) {
        User user = userService.currentUser();
        Household household = householdService.createHousehold(user.getId(), request.name(), false);
        return householdService.get(household.getId(), user.getId());
    }

    @GetMapping("/{id}")
    public HouseholdDto get(@PathVariable String id) {
        return householdService.get(id, SecurityUtils.currentUserId());
    }

    @PostMapping("/{id}/members")
    public HouseholdDto addMember(@PathVariable String id, @Valid @RequestBody AddMemberRequest request) {
        return householdService.addMember(id, SecurityUtils.currentUserId(), request);
    }

    @DeleteMapping("/{id}/members/{memberId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeMember(@PathVariable String id, @PathVariable String memberId) {
        householdService.removeMember(id, SecurityUtils.currentUserId(), memberId);
    }

    @GetMapping("/{id}/inventory")
    public List<MedicineDto> inventory(@PathVariable String id) {
        return medicineService.listForHousehold(id, SecurityUtils.currentUserId());
    }

    @PostMapping("/{id}/consent")
    public ConsentDto consent(@PathVariable String id, @Valid @RequestBody ConsentRequest request) {
        return householdService.recordConsent(id, SecurityUtils.currentUserId(), request);
    }

    @GetMapping("/{id}/consent")
    public List<ConsentDto> consentHistory(@PathVariable String id) {
        return householdService.listConsent(id, SecurityUtils.currentUserId());
    }
}
