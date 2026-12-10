import { Link } from "react-router-dom";
import dayjs from "dayjs";
import { ExternalLink } from "lucide-react";

// Normalises admin-written articles and live feed stories into one card shape.
export const toCard = (a, own) => own
    ? { key: `own-${a.id}`, own: true, to: `/article/${a.id}`, title: a.title, text: a.summary, image: a.image_url, date: a.created_at, tag: a.category, by: a.author }
    : { key: `live-${a.id}`, own: false, href: a.url, title: a.headline, text: a.description, image: a.image, date: a.published, tag: a.team_id ? "Your team" : "Wire", mine: !!a.team_id, by: a.byline };

export default function NewsCard({ item, big = false }) {
    const inner = (
        <>
            {item.image && (
                <div className={`overflow-hidden ${big ? "aspect-[16/9]" : "aspect-[16/10]"}`}>
                    <img src={item.image} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                </div>
            )}
            <div className="p-5">
                <div className="mb-2 flex items-center gap-2">
                    <span className={`mono rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest ${item.own ? "bg-[#FF5E1E] text-white" : item.mine ? "bg-amber-500/15 text-amber-600 dark:bg-amber-400/15 dark:text-amber-400" : "bg-secondary text-secondary-foreground"}`}>{item.own ? `A&A · ${item.tag}` : item.tag}</span>
                    <span className="mono text-[11px] text-muted-foreground">{item.date ? dayjs(item.date).format("MMM D, YYYY") : ""}</span>
                    {!item.own && <ExternalLink className="ml-auto h-3.5 w-3.5 text-muted-foreground" />}
                </div>
                <h3 className={`display leading-tight text-foreground ${big ? "text-3xl" : "text-xl"}`}>{item.title}</h3>
                {item.text && <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">{item.text}</p>}
                {item.by && <p className="mt-3 text-xs text-muted-foreground">By {item.by}</p>}
            </div>
        </>
    );
    const cls = "surface surface-hover group block h-full overflow-hidden";
    return item.own
        ? <Link to={item.to} className={cls} data-testid={`news-card-${item.key}`}>{inner}</Link>
        : <a href={item.href} target="_blank" rel="noopener noreferrer" className={cls} data-testid={`news-card-${item.key}`}>{inner}</a>;
}
