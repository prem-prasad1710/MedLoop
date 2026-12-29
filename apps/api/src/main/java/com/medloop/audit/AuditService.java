package com.medloop.audit;

import com.medloop.common.PageResponse;
import com.medloop.security.UserPrincipal;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

@Service
public class AuditService {

    private final AuditLogRepository repository;

    public AuditService(AuditLogRepository repository) {
        this.repository = repository;
    }

    public void log(String action, String targetType, String targetId, String summary) {
        AuditLog log = new AuditLog();
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getPrincipal() instanceof UserPrincipal principal) {
            log.setActorId(principal.id());
            log.setActorEmail(principal.email());
            log.setActorRole(principal.roles().stream().map(Enum::name).sorted().findFirst().orElse(null));
        } else {
            log.setActorRole("SYSTEM");
        }
        log.setAction(action);
        log.setTargetType(targetType);
        log.setTargetId(targetId);
        log.setSummary(summary);
        repository.save(log);
    }

    public PageResponse<AuditLogDto> list(String action, int page, int size) {
        PageRequest pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100));
        var result = (action == null || action.isBlank())
                ? repository.findAllByOrderByCreatedAtDesc(pageable)
                : repository.findByActionContainingIgnoreCaseOrderByCreatedAtDesc(action.trim(), pageable);
        return PageResponse.of(result, AuditLogDto::from);
    }

    public record AuditLogDto(String id, String actorId, String actorEmail, String actorRole, String action,
                              String targetType, String targetId, String summary, java.time.Instant createdAt) {
        public static AuditLogDto from(AuditLog log) {
            return new AuditLogDto(log.getId(), log.getActorId(), log.getActorEmail(), log.getActorRole(),
                    log.getAction(), log.getTargetType(), log.getTargetId(), log.getSummary(), log.getCreatedAt());
        }
    }
}
