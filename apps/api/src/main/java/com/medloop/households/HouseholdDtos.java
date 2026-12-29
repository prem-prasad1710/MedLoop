package com.medloop.households;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public final class HouseholdDtos {

    private HouseholdDtos() {
    }

    public record MemberDto(String id, String userId, String name, String email, HouseholdRole role,
                            String status, Instant joinedAt) {
        public static MemberDto from(HouseholdMember m) {
            return new MemberDto(m.getId(), m.getUserId(), m.getName(), m.getEmail(), m.getRole(),
                    m.getStatus().name(), m.getJoinedAt());
        }
    }

    public record HouseholdDto(String id, String name, String ownerId, HouseholdRole myRole,
                               List<MemberDto> members, boolean demo, Instant createdAt) {
    }

    public record CreateHouseholdRequest(@NotBlank(message = "Household name is required")
                                         @Size(max = 80, message = "Name is too long") String name) {
    }

    public record AddMemberRequest(
            @NotBlank(message = "Email is required") @Email(message = "Enter a valid email") String email,
            @Size(max = 80) String name,
            @NotNull(message = "Role is required") HouseholdRole role) {
    }

    public record ConsentRequest(@NotBlank(message = "Scope is required") String scope, boolean granted) {
    }

    public record ConsentDto(String id, String householdId, String userId, String scope, boolean granted,
                             Instant createdAt) {
        public static ConsentDto from(ConsentRecord r) {
            return new ConsentDto(r.getId(), r.getHouseholdId(), r.getUserId(), r.getScope(), r.isGranted(),
                    r.getCreatedAt());
        }
    }
}
