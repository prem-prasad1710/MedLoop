package com.medloop.households;

import com.medloop.common.ApiException;
import com.medloop.households.HouseholdDtos.AddMemberRequest;
import com.medloop.households.HouseholdDtos.ConsentDto;
import com.medloop.households.HouseholdDtos.ConsentRequest;
import com.medloop.households.HouseholdDtos.HouseholdDto;
import com.medloop.households.HouseholdDtos.MemberDto;
import com.medloop.users.User;
import com.medloop.users.UserRepository;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;

@Service
public class HouseholdService {

    private final HouseholdRepository householdRepository;
    private final HouseholdMemberRepository memberRepository;
    private final ConsentRecordRepository consentRepository;
    private final UserRepository userRepository;

    public HouseholdService(HouseholdRepository householdRepository, HouseholdMemberRepository memberRepository,
                            ConsentRecordRepository consentRepository, UserRepository userRepository) {
        this.householdRepository = householdRepository;
        this.memberRepository = memberRepository;
        this.consentRepository = consentRepository;
        this.userRepository = userRepository;
    }

    public Household createHousehold(String userId, String name, boolean demo) {
        Household household = new Household();
        household.setName(name.trim());
        household.setOwnerId(userId);
        household.setDemo(demo);
        household = householdRepository.save(household);

        HouseholdMember member = new HouseholdMember();
        member.setHouseholdId(household.getId());
        member.setUserId(userId);
        member.setEmail(userRepository.findById(userId).map(User::getEmail).orElse(null));
        member.setName(userRepository.findById(userId).map(User::getFullName).orElse(null));
        member.setRole(HouseholdRole.ADMIN);
        member.setStatus(HouseholdMember.Status.ACTIVE);
        member.setJoinedAt(Instant.now());
        memberRepository.save(member);
        return household;
    }

    public Household createPersonalHousehold(User user) {
        return createHousehold(user.getId(), user.getFullName() + "'s Cabinet", user.isDemo());
    }

    /** Attaches any pending invitations addressed to this email. */
    public void activatePendingInvites(User user) {
        List<HouseholdMember> invited = memberRepository.findByEmailIgnoreCaseAndStatus(
                user.getEmail(), HouseholdMember.Status.INVITED);
        for (HouseholdMember m : invited) {
            m.setUserId(user.getId());
            m.setName(user.getFullName());
            m.setStatus(HouseholdMember.Status.ACTIVE);
            m.setJoinedAt(Instant.now());
            memberRepository.save(m);
        }
    }

    public List<HouseholdDto> listMine(User user) {
        activatePendingInvites(user);
        return memberRepository.findByUserIdAndStatus(user.getId(), HouseholdMember.Status.ACTIVE).stream()
                .map(m -> householdRepository.findById(m.getHouseholdId())
                        .map(h -> toDto(h, m))
                        .orElse(null))
                .filter(java.util.Objects::nonNull)
                .sorted(Comparator.comparing((HouseholdDto h) -> !"ADMIN".equals(h.myRole().name()))
                        .thenComparing(HouseholdDto::createdAt, Comparator.nullsLast(Comparator.naturalOrder())))
                .toList();
    }

    public Household requireMembership(String householdId, String userId) {
        Household household = householdRepository.findById(householdId)
                .orElseThrow(() -> ApiException.notFound("Household"));
        HouseholdMember member = memberRepository.findByHouseholdIdAndUserId(householdId, userId)
                .filter(m -> m.getStatus() == HouseholdMember.Status.ACTIVE)
                .orElseThrow(() -> ApiException.forbidden("You do not have access to this household"));
        return household;
    }

    public HouseholdMember requireMember(String householdId, String userId) {
        requireMembership(householdId, userId);
        return memberRepository.findByHouseholdIdAndUserId(householdId, userId).orElseThrow();
    }

    public HouseholdMember requireWriteAccess(String householdId, String userId) {
        HouseholdMember member = requireMember(householdId, userId);
        if (member.getRole() == HouseholdRole.VIEWER) {
            throw ApiException.forbidden("You have view-only access to this household");
        }
        return member;
    }

    public HouseholdMember requireAdmin(String householdId, String userId) {
        HouseholdMember member = requireMember(householdId, userId);
        if (member.getRole() != HouseholdRole.ADMIN) {
            throw ApiException.forbidden("Only a household admin can perform this action");
        }
        return member;
    }

    /** Resolves the household to operate on: explicit id (membership checked) or the user's primary household. */
    public String resolveHouseholdId(String requestedHouseholdId, String userId) {
        if (requestedHouseholdId != null && !requestedHouseholdId.isBlank()) {
            requireMembership(requestedHouseholdId, userId);
            return requestedHouseholdId;
        }
        List<HouseholdMember> memberships = memberRepository.findByUserIdAndStatus(userId, HouseholdMember.Status.ACTIVE);
        return memberships.stream()
                .filter(m -> m.getRole() == HouseholdRole.ADMIN)
                .map(HouseholdMember::getHouseholdId)
                .findFirst()
                .or(() -> memberships.stream().map(HouseholdMember::getHouseholdId).findFirst())
                .orElseThrow(() -> ApiException.unprocessable("NO_HOUSEHOLD", "Create a household first"));
    }

    public HouseholdDto get(String householdId, String userId) {
        Household household = requireMembership(householdId, userId);
        return toDto(household, requireMember(householdId, userId));
    }

    public HouseholdDto addMember(String householdId, String requesterId, AddMemberRequest request) {
        requireAdmin(householdId, requesterId);
        String email = request.email().trim().toLowerCase();
        User existing = userRepository.findByEmailIgnoreCase(email).orElse(null);
        if (existing != null && memberRepository.findByHouseholdIdAndUserId(householdId, existing.getId()).isPresent()) {
            throw ApiException.conflict("ALREADY_MEMBER", "This person is already part of the household");
        }
        if (existing == null && memberRepository.findByEmailIgnoreCaseAndStatus(email, HouseholdMember.Status.INVITED)
                .stream().anyMatch(m -> m.getHouseholdId().equals(householdId))) {
            throw ApiException.conflict("ALREADY_INVITED", "An invitation is already pending for this email");
        }
        HouseholdMember member = new HouseholdMember();
        member.setHouseholdId(householdId);
        member.setEmail(email);
        member.setName(existing != null ? existing.getFullName() : (request.name() != null ? request.name().trim() : email));
        member.setRole(request.role());
        if (existing != null) {
            member.setUserId(existing.getId());
            member.setStatus(HouseholdMember.Status.ACTIVE);
            member.setJoinedAt(Instant.now());
        } else {
            member.setStatus(HouseholdMember.Status.INVITED);
        }
        memberRepository.save(member);
        return toDto(householdRepository.findById(householdId).orElseThrow(), requireMember(householdId, requesterId));
    }

    public void removeMember(String householdId, String requesterId, String memberId) {
        requireAdmin(householdId, requesterId);
        Household household = householdRepository.findById(householdId).orElseThrow();
        HouseholdMember target = memberRepository.findById(memberId)
                .or(() -> memberRepository.findByHouseholdIdAndUserId(householdId, memberId))
                .filter(m -> m.getHouseholdId().equals(householdId))
                .orElseThrow(() -> ApiException.notFound("Household member"));
        if (household.getOwnerId().equals(target.getUserId())) {
            throw ApiException.badRequest("CANNOT_REMOVE_OWNER", "The household owner cannot be removed");
        }
        memberRepository.delete(target);
    }

    public ConsentDto recordConsent(String householdId, String userId, ConsentRequest request) {
        requireMembership(householdId, userId);
        ConsentRecord record = new ConsentRecord();
        record.setHouseholdId(householdId);
        record.setUserId(userId);
        record.setScope(request.scope());
        record.setGranted(request.granted());
        return ConsentDto.from(consentRepository.save(record));
    }

    public List<ConsentDto> listConsent(String householdId, String userId) {
        requireMembership(householdId, userId);
        return consentRepository.findByHouseholdIdAndUserIdOrderByCreatedAtDesc(householdId, userId).stream()
                .map(ConsentDto::from).toList();
    }

    public HouseholdDto toDto(Household household, HouseholdMember viewer) {
        List<MemberDto> members = memberRepository.findByHouseholdId(household.getId()).stream()
                .map(MemberDto::from).toList();
        return new HouseholdDto(household.getId(), household.getName(), household.getOwnerId(), viewer.getRole(),
                members, household.isDemo(), household.getCreatedAt());
    }
}
