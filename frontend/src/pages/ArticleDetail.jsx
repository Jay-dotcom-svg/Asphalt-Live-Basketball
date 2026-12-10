import { useParams, Link } from "react-router-dom";
import dayjs from "dayjs";
import { ArrowLeft } from "lucide-react";
import { useApi } from "@/lib/api";
import { Query } from "@/components/bits";

export default function ArticleDetail() {
    const { articleId } = useParams();
    const q = useApi(`/articles/${articleId}`);
    return (
        <Query q={q}>
            {(a) => (
                <article className="mx-auto max-w-3xl" data-testid="article-detail-page">
                    <Link to={`/${a.league === "all" ? "nba" : a.league}/news`} data-testid="article-back-link" className="mono mb-6 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-orange-400 hover:text-orange-300">
                        <ArrowLeft className="h-3.5 w-3.5" />Back to news
                    </Link>
                    <p className="eyebrow mb-3">A&amp;A Original · {a.category}</p>
                    <h1 className="display text-4xl leading-[0.95] text-foreground sm:text-5xl lg:text-6xl" data-testid="article-title">{a.title}</h1>
                    <p className="mt-4 text-sm text-muted-foreground">By {a.author} · {dayjs(a.created_at).format("MMMM D, YYYY")}</p>
                    {a.image_url && <img src={a.image_url} alt="" className="mt-8 aspect-[16/9] w-full rounded-xl border border-border object-cover" />}
                    {a.summary && <p className="mt-8 border-l-2 border-[#FF5E1E] pl-5 text-lg text-foreground/90">{a.summary}</p>}
                    <div className="mt-8 whitespace-pre-wrap text-base leading-relaxed text-foreground/80" data-testid="article-body">{a.body}</div>
                </article>
            )}
        </Query>
    );
}
