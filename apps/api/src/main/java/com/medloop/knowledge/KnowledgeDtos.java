package com.medloop.knowledge;

import java.util.List;

public final class KnowledgeDtos {

    private KnowledgeDtos() {
    }

    public record ArticleDto(String id, String slug, String title, String summary, String category, int readMinutes,
                             String body, List<String> sources, String reviewedBy, boolean expertReviewed, boolean demo) {
        public static ArticleDto from(KnowledgeArticle a) {
            return new ArticleDto(a.getId(), a.getSlug(), a.getTitle(), a.getSummary(), a.getCategory(),
                    a.getReadMinutes(), a.getBody(), a.getSources(), a.getReviewedBy(), a.isExpertReviewed(), a.isDemo());
        }
    }

    public record CompleteResponse(boolean completed, int pointsAwarded, int pointsBalance) {
    }
}
