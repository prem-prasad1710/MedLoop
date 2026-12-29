import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Clock, ShieldCheck } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Callout, DemoBadge } from "@/components/ui/callout";
import { ErrorState, LoadingList } from "@/components/ui/query-state";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { PageHero, Section } from "@/features/marketing/components";
import type { KnowledgeArticle } from "@/types/api";

export function LearnPage() {
  const query = useQuery({
    queryKey: ["knowledge", "articles"],
    queryFn: () => api.get<KnowledgeArticle[]>("/knowledge/articles"),
  });

  return (
    <>
      <PageHero
        eyebrow="Medicine Safety Knowledge Centre"
        title="Trustworthy, practical medicine safety education"
        description="Short, readable guides on storing medicines, understanding expiry dates, responsible disposal, prescription safety and organising a household cabinet."
      />
      <Section className="pt-12">
        <Callout tone="warning" title="Editorial drafts pending pharmacist sign-off" className="mb-8">
          The articles in this demo environment are clearly labelled editorial drafts. They are written from general safety principles and are pending review and sign-off by a registered pharmacist before they are treated as expert-reviewed content. They are general education, not medical advice.
        </Callout>

        {query.isLoading && <LoadingList rows={4} />}
        {query.isError && <ErrorState error={query.error} onRetry={() => query.refetch()} />}
        {query.data && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {query.data.map((article) => (
              <Link
                key={article.id}
                to={`/learn/${article.slug}`}
                className="group flex flex-col rounded-xl border border-border bg-card p-5 shadow-card transition-all hover:border-primary/40 hover:shadow-float focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="accent">{article.category}</Badge>
                  {!article.expertReviewed && <DemoBadge label="Editorial draft" />}
                </div>
                <h2 className="mt-4 text-[16px] font-semibold leading-snug tracking-tight group-hover:text-primary">{article.title}</h2>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{article.summary}</p>
                <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <Clock className="size-3.5" /> {article.readMinutes} min read
                  </span>
                  <span className="flex items-center gap-1 font-medium text-primary">
                    Read <ArrowRight className="size-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </Section>
    </>
  );
}

export function ArticlePage() {
  const { slug = "" } = useParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const articleQuery = useQuery({
    queryKey: ["knowledge", "article", slug],
    queryFn: () => api.get<KnowledgeArticle>(`/knowledge/articles/${slug}`),
    enabled: !!slug,
  });

  const complete = useMutation({
    mutationFn: (id: string) => api.post<{ completed: boolean; pointsAwarded: number; pointsBalance: number }>(`/knowledge/articles/${id}/complete`),
    onSuccess: (data) => {
      if (data.pointsAwarded > 0) {
        toast.success(`+${data.pointsAwarded} Impact Points — learning activity completed`);
      } else {
        toast.info("You have already completed this learning activity");
      }
      queryClient.invalidateQueries({ queryKey: ["rewards"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  if (articleQuery.isLoading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <LoadingList rows={3} />
      </div>
    );
  }
  if (articleQuery.isError || !articleQuery.data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <ErrorState error={articleQuery.error ?? new Error("Article not found")} onRetry={() => articleQuery.refetch()} />
        <Button asChild variant="outline" className="mt-4">
          <Link to="/learn">Back to all articles</Link>
        </Button>
      </div>
    );
  }

  const article = articleQuery.data;

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link to="/learn">
          <ArrowLeft /> Knowledge centre
        </Link>
      </Button>
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <Badge tone="accent">{article.category}</Badge>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Clock className="size-3.5" /> {article.readMinutes} min read
        </span>
        {!article.expertReviewed && <DemoBadge label="Editorial draft — pending pharmacist review" />}
      </div>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">{article.title}</h1>
      <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">{article.summary}</p>

      <div className="mt-8 space-y-5 border-t border-border pt-8 text-[15px] leading-[1.75] text-foreground/90">
        {article.body.split("\n\n").map((paragraph) => (
          <p key={paragraph.slice(0, 40)}>{paragraph}</p>
        ))}
      </div>

      <div className="mt-10 rounded-xl border border-border bg-secondary/50 p-5">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <BookOpen className="size-4 text-primary" /> Sources & basis
        </p>
        <ul className="mt-3 space-y-1.5 text-sm text-muted-foreground">
          {article.sources.map((source) => (
            <li key={source} className="flex gap-2">
              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
              {source}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          {article.expertReviewed
            ? `Reviewed by ${article.reviewedBy ?? "a registered pharmacist"}.`
            : "This article is an editorial draft and has not yet been signed off by a registered pharmacist. It is general education and not a substitute for professional advice."}
        </p>
      </div>

      <div className="mt-8 flex flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" />
          <div>
            <p className="text-sm font-semibold">Finished this learning activity?</p>
            <p className="text-sm text-muted-foreground">Signed-in users earn +10 Impact Points for each article, once.</p>
          </div>
        </div>
        {user ? (
          <Button onClick={() => complete.mutate(article.id)} disabled={complete.isPending}>
            {complete.isSuccess ? <CheckCircle2 /> : null} {complete.isPending ? "Saving…" : "Mark as completed"}
          </Button>
        ) : (
          <Button asChild variant="outline">
            <Link to="/login" state={{ from: `/learn/${article.slug}` }}>
              Sign in to earn points
            </Link>
          </Button>
        )}
      </div>
    </div>
  );
}
