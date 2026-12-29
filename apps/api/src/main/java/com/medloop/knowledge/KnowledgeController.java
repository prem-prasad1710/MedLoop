package com.medloop.knowledge;

import com.medloop.knowledge.KnowledgeDtos.ArticleDto;
import com.medloop.knowledge.KnowledgeDtos.CompleteResponse;
import com.medloop.security.SecurityUtils;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/knowledge/articles")
public class KnowledgeController {

    private final KnowledgeService knowledgeService;

    public KnowledgeController(KnowledgeService knowledgeService) {
        this.knowledgeService = knowledgeService;
    }

    @GetMapping
    public List<ArticleDto> list() {
        return knowledgeService.list();
    }

    @GetMapping("/{slug}")
    public ArticleDto get(@PathVariable String slug) {
        return knowledgeService.getBySlug(slug);
    }

    @PostMapping("/{id}/complete")
    public CompleteResponse complete(@PathVariable String id) {
        return knowledgeService.complete(id, SecurityUtils.currentUserId());
    }
}
