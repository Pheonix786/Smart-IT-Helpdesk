import { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpen, Search, Plus, Pencil, Save, X, Archive, Send, RefreshCw, ThumbsUp, ThumbsDown, Tag } from "lucide-react";
import api from "../../services/api";

const CATEGORIES = ["Network", "Hardware", "Software", "Security", "Account Access", "Email & Collaboration", "Printers & Peripherals", "Other"];
const EMPTY_FORM = { title: "", summary: "", content: "", category: "Software", tagsText: "", status: "draft" };

export default function KnowledgeBase({ canManage = false }) {
  const [articles, setArticles] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selected, setSelected] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [showEditor, setShowEditor] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadArticles = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await api.get("/knowledge-base", { params: { search: search.trim() || undefined, category: category === "all" ? undefined : category, limit: 100 } });
      setArticles(Array.isArray(response.data) ? response.data : []);
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to load Knowledge Base articles.");
    } finally { setLoading(false); }
  }, [search, category]);

  useEffect(() => { loadArticles(); }, [loadArticles]);

  const startCreate = () => { setEditingId(null); setForm(EMPTY_FORM); setShowEditor(true); setSelected(null); setNotice(""); };
  const startEdit = article => {
    setEditingId(article.id);
    setForm({ title: article.title, summary: article.summary, content: article.content, category: article.category, tagsText: (article.tags || []).join(", "), status: article.status });
    setShowEditor(true); setSelected(null); setNotice("");
  };

  const saveArticle = async event => {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    const payload = { title: form.title, summary: form.summary, content: form.content, category: form.category, tags: form.tagsText.split(",").map(tag => tag.trim()).filter(Boolean), status: form.status };
    try {
      if (editingId) await api.put(`/knowledge-base/${editingId}`, payload);
      else await api.post("/knowledge-base", payload);
      setShowEditor(false); setEditingId(null); setForm(EMPTY_FORM); setNotice(editingId ? "Article updated." : "Article created.");
      await loadArticles();
    } catch (err) { setError(err.response?.data?.detail || "Unable to save this article."); }
    finally { setSaving(false); }
  };

  const changeStatus = async (article, status) => {
    try {
      await api.patch(`/knowledge-base/${article.id}/status`, { status });
      setNotice(`Article ${status}.`); setSelected(null); await loadArticles();
    } catch (err) { setError(err.response?.data?.detail || "Unable to update article status."); }
  };

  const submitFeedback = async (article, helpful) => {
    try {
      await api.post(`/knowledge-base/${article.id}/feedback`, { helpful });
      setNotice("Thanks! Your feedback helps improve these guides."); await loadArticles();
      setSelected(current => current?.id === article.id ? { ...current, my_feedback: helpful } : current);
    } catch (err) { setError(err.response?.data?.detail || "Unable to submit feedback."); }
  };

  const statusClass = status => status === "published" ? "bg-emerald-500/10 text-emerald-300" : status === "archived" ? "bg-slate-700 text-slate-400" : "bg-amber-500/10 text-amber-300";

  return <div className="space-y-5 text-white">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><div className="flex items-center gap-2"><BookOpen className="text-violet-300"/><h2 className="text-2xl font-bold">Knowledge Base</h2></div><p className="mt-1 text-sm text-slate-400">Practical, verified guides for common IT issues.</p></div>
      {canManage && <button onClick={startCreate} className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold hover:bg-violet-500"><Plus size={17}/> New article</button>}
    </div>

    {error && <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">{error}</p>}
    {notice && <p className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-sm text-emerald-300">{notice}</p>}

    {showEditor && canManage && <form onSubmit={saveArticle} className="space-y-3 rounded-2xl border border-violet-500/30 bg-[#111B2E] p-5">
      <div className="flex items-center justify-between"><h3 className="font-semibold">{editingId ? "Edit article" : "Create article"}</h3><button type="button" onClick={() => setShowEditor(false)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-800"><X size={18}/></button></div>
      <input required minLength={5} maxLength={180} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Article title" className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm outline-none focus:border-violet-500"/>
      <input required minLength={10} maxLength={500} value={form.summary} onChange={e => setForm({ ...form, summary: e.target.value })} placeholder="Short summary" className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm outline-none focus:border-violet-500"/>
      <div className="grid gap-3 sm:grid-cols-3"><select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-3 text-sm">{CATEGORIES.map(item => <option key={item}>{item}</option>)}</select><input value={form.tagsText} onChange={e => setForm({ ...form, tagsText: e.target.value })} placeholder="Tags, comma separated" className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm sm:col-span-1"/><select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })} className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-3 text-sm"><option value="draft">Draft</option><option value="published">Publish now</option></select></div>
      <textarea required minLength={20} rows={9} value={form.content} onChange={e => setForm({ ...form, content: e.target.value })} placeholder="Write the troubleshooting steps, prerequisites and resolution..." className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm leading-6 outline-none focus:border-violet-500"/>
      <div className="flex justify-end gap-2"><button type="button" onClick={() => setShowEditor(false)} className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm">Cancel</button><button disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold disabled:opacity-50">{saving ? <RefreshCw size={16} className="animate-spin"/> : <Save size={16}/>}Save article</button></div>
    </form>}

    <div className="grid gap-3 md:grid-cols-[1fr_230px]"><div className="relative"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search guides, keywords or symptoms..." className="w-full rounded-xl border border-slate-700 bg-[#111B2E] py-3 pl-10 pr-4 text-sm outline-none focus:border-violet-500"/></div><select value={category} onChange={e => setCategory(e.target.value)} className="rounded-xl border border-slate-700 bg-[#111B2E] px-4 py-3 text-sm"><option value="all">All categories</option>{CATEGORIES.map(item => <option key={item}>{item}</option>)}</select></div>

    {loading ? <div className="py-12 text-center text-sm text-slate-400"><RefreshCw className="mx-auto mb-2 animate-spin"/>Loading articles...</div> : articles.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-700 py-12 text-center"><BookOpen className="mx-auto mb-3 text-slate-600" size={30}/><p className="font-medium text-slate-300">No articles found</p><p className="mt-1 text-sm text-slate-500">Try another search or category.</p></div> : <div className="grid gap-3 lg:grid-cols-2">{articles.map(article => <article key={article.id} className="rounded-2xl border border-slate-800 bg-[#111B2E] p-5">
      <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-violet-300">{article.category}</p><h3 className="mt-2 font-semibold text-white">{article.title}</h3></div>{canManage && <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase ${statusClass(article.status)}`}>{article.status}</span>}</div>
      <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-400">{article.summary}</p>
      {(article.tags || []).length > 0 && <div className="mt-3 flex flex-wrap gap-2">{article.tags.map(tag => <span key={tag} className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2 py-1 text-[11px] text-slate-400"><Tag size={11}/>{tag}</span>)}</div>}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3"><span className="text-xs text-slate-500">{article.helpful_count || 0} found helpful</span><div className="flex flex-wrap gap-2"><button onClick={() => setSelected(article)} className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800">Read guide</button>{canManage && <button onClick={() => startEdit(article)} className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"><Pencil size={13}/> Edit</button>}</div></div>
    </article>)}</div>}

    {selected && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true"><section className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-700 bg-[#111B2E] p-5 sm:p-7"><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-wide text-violet-300">{selected.category}</p><h2 className="mt-2 text-xl font-bold">{selected.title}</h2><p className="mt-2 text-sm text-slate-400">{selected.summary}</p></div><button onClick={() => setSelected(null)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-800"><X size={20}/></button></div><div className="mt-6 whitespace-pre-wrap text-sm leading-7 text-slate-200">{selected.content}</div>
      {!canManage && <div className="mt-6 border-t border-slate-800 pt-5"><p className="text-sm font-semibold">Was this guide helpful?</p><div className="mt-3 flex gap-2"><button onClick={() => submitFeedback(selected, true)} className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm ${selected.my_feedback === true ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-300" : "border-slate-700 text-slate-300 hover:bg-slate-800"}`}><ThumbsUp size={16}/> Yes</button><button onClick={() => submitFeedback(selected, false)} className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm ${selected.my_feedback === false ? "border-rose-500/50 bg-rose-500/10 text-rose-300" : "border-slate-700 text-slate-300 hover:bg-slate-800"}`}><ThumbsDown size={16}/> No</button></div></div>}
      {canManage && <div className="mt-6 flex flex-wrap gap-2 border-t border-slate-800 pt-5"><button onClick={() => { setSelected(null); startEdit(selected); }} className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2.5 text-sm"><Pencil size={15}/> Edit article</button>{selected.status !== "published" && <button onClick={() => changeStatus(selected, "published")} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold"><Send size={15}/> Publish</button>}{selected.status !== "archived" && <button onClick={() => changeStatus(selected, "archived")} className="inline-flex items-center gap-2 rounded-xl border border-amber-500/30 px-4 py-2.5 text-sm text-amber-300"><Archive size={15}/> Archive</button>}{selected.status !== "draft" && <button onClick={() => changeStatus(selected, "draft")} className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm">Move to draft</button>}</div>}
    </section></div>}
  </div>;
}
