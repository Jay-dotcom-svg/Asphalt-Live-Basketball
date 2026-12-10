import { useState } from "react";
import { Navigate, Link } from "react-router-dom";
import { useAuth } from "@/components/auth/AuthProvider";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import dayjs from "dayjs";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, ShieldAlert, Star } from "lucide-react";
import { useAuthed, useMe, useApi, errMsg, LEAGUES } from "@/lib/api";
import { PageHeader, Loading, ErrorBox, Empty } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const refreshArticles = (qc) =>
    qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("/articles") });

const BLANK = { title: "", summary: "", body: "", image_url: "", league: "all", category: "News", author: "A&A Staff", featured: false };
const CATEGORIES = ["News", "Game Recap", "Trade Rumors", "Draft Prospect", "Streetball Heritage", "Opinion"];

function ArticleForm({ initial, onClose }) {
    const call = useAuthed();
    const qc = useQueryClient();
    const [f, setF] = useState(initial);
    const [saving, setSaving] = useState(false);
    const set = (k) => (e) => setF({ ...f, [k]: e?.target ? e.target.value : e });
    const save = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const { id, created_at, updated_at, ...body } = f;
            await (id ? call("put", `/articles/${id}`, body) : call("post", "/articles", body));
            toast.success(id ? "Article updated" : "Article published");
            refreshArticles(qc);
            onClose();
        } catch (err) { toast.error(errMsg(err)); } finally { setSaving(false); }
    };
    return (
        <form onSubmit={save} className="space-y-4" data-testid="article-form">
            <div><Label>Title</Label><Input required minLength={3} value={f.title} onChange={set("title")} data-testid="article-title-input" /></div>
            <div><Label>Summary</Label><Input value={f.summary} onChange={set("summary")} maxLength={500} data-testid="article-summary-input" /></div>
            <div><Label>Body</Label><Textarea required rows={8} value={f.body} onChange={set("body")} data-testid="article-body-input" /></div>
            <div><Label>Cover image link</Label><Input type="url" placeholder="https://…" value={f.image_url} onChange={set("image_url")} data-testid="article-image-input" /></div>
            <div className="grid gap-4 sm:grid-cols-3">
                <div><Label>League</Label>
                    <Select value={f.league} onValueChange={set("league")}>
                        <SelectTrigger data-testid="article-league-select"><SelectValue /></SelectTrigger>
                        <SelectContent><SelectItem value="all">All leagues</SelectItem>{LEAGUES.map((l) => <SelectItem key={l.key} value={l.key}>{l.name}</SelectItem>)}</SelectContent>
                    </Select>
                </div>
                <div><Label>Category</Label>
                    <Select value={f.category} onValueChange={set("category")}>
                        <SelectTrigger data-testid="article-category-select"><SelectValue /></SelectTrigger>
                        <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                    </Select>
                </div>
                <div><Label>Author</Label><Input value={f.author} onChange={set("author")} data-testid="article-author-input" /></div>
            </div>
            <label className="flex items-center gap-3 text-sm text-foreground/80">
                <Switch checked={f.featured} onCheckedChange={set("featured")} data-testid="article-featured-switch" />Feature as the home page top story
            </label>
            <DialogFooter>
                <Button type="button" variant="outline" onClick={onClose} data-testid="article-cancel-btn">Cancel</Button>
                <Button type="submit" disabled={saving} data-testid="article-save-btn">{saving ? "Saving…" : f.id ? "Save changes" : "Publish"}</Button>
            </DialogFooter>
        </form>
    );
}

function Articles() {
    const call = useAuthed();
    const qc = useQueryClient();
    const q = useApi("/articles");
    const [editing, setEditing] = useState(null);
    const remove = async (a) => {
        if (!window.confirm(`Delete "${a.title}"?`)) return;
        try { await call("delete", `/articles/${a.id}`); toast.success("Article deleted"); refreshArticles(qc); }
        catch (err) { toast.error(errMsg(err)); }
    };
    return (
        <div>
            <div className="mb-4 flex justify-end">
                <Button onClick={() => setEditing(BLANK)} data-testid="admin-article-create-btn"><Plus className="mr-1 h-4 w-4" />New article</Button>
            </div>
            {q.isLoading ? <Loading label="Loading articles" /> : q.isError ? <ErrorBox error={q.error} /> : !q.data.length ? <Empty>No articles yet. Publish your first story.</Empty> : (
                <div className="surface divide-y divide-border" data-testid="admin-articles-list">
                    {q.data.map((a) => (
                        <div key={a.id} className="flex items-center gap-4 p-5" data-testid={`admin-article-row-${a.id}`}>
                            <div className="min-w-0 flex-1">
                                <Link to={`/article/${a.id}`} className="display flex items-center gap-2 truncate text-xl text-foreground hover:text-orange-500">
                                    {a.featured && <Star className="h-4 w-4 shrink-0 fill-amber-500 text-amber-500 dark:fill-amber-400 dark:text-amber-400" />}{a.title}
                                </Link>
                                <p className="mono mt-1 text-[11px] uppercase tracking-widest text-muted-foreground">
                                    {a.league === "all" ? "All leagues" : LEAGUES.find((l) => l.key === a.league)?.name} · {a.category} · {dayjs(a.created_at).format("MMM D, YYYY")}
                                </p>
                            </div>
                            <Button size="icon" variant="outline" onClick={() => setEditing(a)} data-testid={`admin-article-edit-${a.id}`}><Pencil className="h-4 w-4" /></Button>
                            <Button size="icon" variant="outline" onClick={() => remove(a)} data-testid={`admin-article-delete-${a.id}`} className="hover:border-red-500/60 hover:text-red-400"><Trash2 className="h-4 w-4" /></Button>
                        </div>
                    ))}
                </div>
            )}
            <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
                <DialogContent className="max-h-[90vh] overflow-y-auto border-border bg-card sm:max-w-2xl">
                    <DialogHeader>
                        <DialogTitle className="display text-2xl">{editing?.id ? "Edit article" : "New article"}</DialogTitle>
                        <DialogDescription>Your stories appear above the live league headlines.</DialogDescription>
                    </DialogHeader>
                    {editing && <ArticleForm key={editing.id || "new"} initial={editing} onClose={() => setEditing(null)} />}
                </DialogContent>
            </Dialog>
        </div>
    );
}

function Users({ meId }) {
    const call = useAuthed();
    const qc = useQueryClient();
    const q = useQuery({ queryKey: ["users", meId], gcTime: 0, queryFn: () => call("get", "/users") });
    const change = async (u, role) => {
        try { await call("patch", `/users/${u.user_id}/role`, { role }); toast.success("Role updated"); }
        catch (err) { toast.error(errMsg(err)); }
        qc.invalidateQueries({ queryKey: ["users"] });
        qc.invalidateQueries({ queryKey: ["me"] });
    };
    if (q.isLoading) return <Loading label="Loading users" />;
    if (q.isError) return <ErrorBox error={q.error} />;
    return (
        <div className="surface divide-y divide-border" data-testid="admin-users-list">
            {q.data.users.map((u) => (
                <div key={u.user_id} className="flex items-center gap-4 p-5" data-testid={`admin-user-row-${u.user_id}`}>
                    <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-foreground">{u.email || u.user_id}{u.user_id === meId && <span className="mono ml-2 text-[10px] uppercase text-orange-500">You</span>}</p>
                        <p className="mono truncate text-[11px] text-muted-foreground">{u.user_id}</p>
                    </div>
                    <Select value={u.role} onValueChange={(r) => change(u, r)}>
                        <SelectTrigger className="w-36" data-testid={`admin-user-role-${u.user_id}`}><SelectValue /></SelectTrigger>
                        <SelectContent>{q.data.roles.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
                    </Select>
                </div>
            ))}
        </div>
    );
}

function Panel() {
    const me = useMe();
    if (me.isLoading) return <Loading label="Checking access" />;
    if (me.isError) return <ErrorBox error={me.error} />;
    if (me.data.role !== "admin") {
        return (
            <div className="surface mx-auto flex max-w-lg flex-col items-center gap-3 p-10 text-center" data-testid="admin-no-access">
                <ShieldAlert className="h-8 w-8 text-orange-500" />
                <h1 className="display text-3xl text-foreground">Admins only</h1>
                <p className="text-sm text-muted-foreground">You are signed in as {me.data.email}, which does not have admin access. Ask an admin to upgrade your role.</p>
            </div>
        );
    }
    return (
        <div data-testid="admin-page">
            <PageHeader eyebrow="Control room" title="Admin" />
            <Tabs defaultValue="articles">
                <TabsList className="mb-6">
                    <TabsTrigger value="articles" data-testid="admin-tab-articles">Articles</TabsTrigger>
                    <TabsTrigger value="users" data-testid="admin-tab-users">Users</TabsTrigger>
                </TabsList>
                <TabsContent value="articles"><Articles /></TabsContent>
                <TabsContent value="users"><Users meId={me.data.user_id} /></TabsContent>
            </Tabs>
        </div>
    );
}

export default function Admin() {
    const { isLoaded, isSignedIn } = useAuth();
    if (!isLoaded) return <Loading label="Checking session" />;
    return isSignedIn ? <Panel /> : <Navigate to="/sign-in" replace />;
}
