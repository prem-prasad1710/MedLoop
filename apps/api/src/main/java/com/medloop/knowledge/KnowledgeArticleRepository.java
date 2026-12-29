package com.medloop.knowledge;

import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

public interface KnowledgeArticleRepository extends MongoRepository<KnowledgeArticle, String> {

    List<KnowledgeArticle> findAllByOrderByDisplayOrderAsc();

    Optional<KnowledgeArticle> findBySlug(String slug);

    boolean existsBySlug(String slug);
}
