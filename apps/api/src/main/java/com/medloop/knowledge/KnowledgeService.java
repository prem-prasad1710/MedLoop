package com.medloop.knowledge;

import com.medloop.common.ApiException;
import com.medloop.knowledge.KnowledgeDtos.ArticleDto;
import com.medloop.knowledge.KnowledgeDtos.CompleteResponse;
import com.medloop.rewards.RewardEnums;
import com.medloop.rewards.RewardsService;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class KnowledgeService {

    private final KnowledgeArticleRepository repository;
    private final RewardsService rewardsService;

    public KnowledgeService(KnowledgeArticleRepository repository, RewardsService rewardsService) {
        this.repository = repository;
        this.rewardsService = rewardsService;
    }

    public List<ArticleDto> list() {
        return repository.findAllByOrderByDisplayOrderAsc().stream().map(ArticleDto::from).toList();
    }

    public ArticleDto getBySlug(String slug) {
        return repository.findBySlug(slug).map(ArticleDto::from).orElseThrow(() -> ApiException.notFound("Article"));
    }

    public CompleteResponse complete(String articleId, String userId) {
        KnowledgeArticle article = repository.findById(articleId).orElseThrow(() -> ApiException.notFound("Article"));
        var result = rewardsService.award(userId, RewardEnums.Reason.EDUCATION_COMPLETED,
                RewardsService.POINTS_EDUCATION_COMPLETED, "education:" + article.getId(),
                "Completed the learning activity: " + article.getTitle());
        return new CompleteResponse(true, result.points(), rewardsService.balance(userId).balance());
    }
}
