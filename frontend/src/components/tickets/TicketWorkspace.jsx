import { useEffect, useRef, useState } from "react";
import { MessageSquare, Send, PlusCircle, RefreshCw, UserRound, CheckCircle2, RotateCcw, Clock3, Sparkles, BookOpen, X, Bot, Headphones } from "lucide-react";
import api from "../../services/api";
import SLAStatus from "./SLAStatus";

const initialForm = { title: "", description: "", category: "software", priority: "medium" };

function TicketWorkspace({ role, tickets, loading, error, onRefresh, view = "all" }) {
  const [form, setForm] = useState(initialForm);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState("");
  const [createdTicket, setCreatedTicket] = useState(null);
  const [aiPredicting, setAiPredicting] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState(null);
  const [aiError, setAiError] = useState("");
  const [aiTroubleshooting, setAiTroubleshooting] = useState(false);
  const [aiTroubleshootResult, setAiTroubleshootResult] = useState(null);
  const [aiTroubleshootError, setAiTroubleshootError] = useState("");
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [chatSending, setChatSending] = useState(false);
  const [chatError, setChatError] = useState("");
  const [chatResolved, setChatResolved] = useState(false);
  const [chatSources, setChatSources] = useState([]);
  const [handoffCreating, setHandoffCreating] = useState(false);
  const [openComments, setOpenComments] = useState({});
  const [comments, setComments] = useState({});
  const [drafts, setDrafts] = useState({});
  const [busy, setBusy] = useState({});
  const [knowledgeSuggestions, setKnowledgeSuggestions] = useState([]);
  const [knowledgeLoading, setKnowledgeLoading] = useState(false);
  const [selectedGuide, setSelectedGuide] = useState(null);
  const [selectedDescription, setSelectedDescription] = useState(null);
  const knowledgeRequestId = useRef(0);

  useEffect(() => {
    const requestId = ++knowledgeRequestId.current;
    if (role !== "employee" || view === "list") {
      setKnowledgeSuggestions([]);
      setKnowledgeLoading(false);
      return undefined;
    }

    const query = `${form.title} ${form.description}`.trim();
    if (query.length < 8) {
      setKnowledgeSuggestions([]);
      setKnowledgeLoading(false);
      return undefined;
    }

    const timer = window.setTimeout(async () => {
      setKnowledgeLoading(true);
      try {
        const response = await api.get("/knowledge-base", {
          params: { search: query.slice(0, 180), limit: 3 },
        });
        if (knowledgeRequestId.current === requestId) {
          setKnowledgeSuggestions(Array.isArray(response.data) ? response.data : []);
        }
      } catch {
        // Ticket creation remains available even if Knowledge Base is temporarily unavailable.
        if (knowledgeRequestId.current === requestId) {
          setKnowledgeSuggestions([]);
        }
      } finally {
        if (knowledgeRequestId.current === requestId) {
          setKnowledgeLoading(false);
        }
      }
    }, 450);

    return () => {
      window.clearTimeout(timer);
      if (knowledgeRequestId.current === requestId) {
        knowledgeRequestId.current += 1;
      }
    };
  }, [role, view, form.title, form.description]);

  const updateForm = (key, value) => {
    setForm(current => ({ ...current, [key]: value }));
    if (key === "title" || key === "description") {
      setAiSuggestion(null);
      setAiError("");
      setAiTroubleshootResult(null);
      setAiTroubleshootError("");
    }
  };

  const getAICategorySuggestion = async () => {
    if (form.title.trim().length < 5 || form.description.trim().length < 10) {
      setAiError("Enter a title (at least 5 characters) and description (at least 10 characters) first.");
      return;
    }
    setAiPredicting(true);
    setAiError("");
    setAiSuggestion(null);
    try {
      const response = await api.post("/tickets/ai-predict", {
        title: form.title,
        description: form.description
      });
      setAiSuggestion(response.data);
    } catch (err) {
      setAiError(err.response?.data?.detail || "AI suggestion is unavailable. You can still choose a category manually.");
    } finally {
      setAiPredicting(false);
    }
  };

  const getAIResolution = async () => {
    if (form.title.trim().length < 5 || form.description.trim().length < 10) {
      setAiTroubleshootError("Enter a title (at least 5 characters) and description (at least 10 characters) first.");
      return;
    }

    setAiTroubleshooting(true);
    setAiTroubleshootError("");
    setAiTroubleshootResult(null);

    try {
      const response = await api.post("/ai-assistant/troubleshoot", {
        title: form.title.trim(),
        description: form.description.trim(),
      });
      setAiTroubleshootResult(response.data);
    } catch (err) {
      setAiTroubleshootError(
        err.response?.data?.detail ||
        "AI troubleshooting is temporarily unavailable. You can still create your support ticket."
      );
    } finally {
      setAiTroubleshooting(false);
    }
  };

  const openAIChat = () => {
    if (form.title.trim().length < 5 || form.description.trim().length < 10) {
      setChatError("Enter an issue title and description first.");
      return;
    }
    setChatMessages([]);
    setChatInput("");
    setChatError("");
    setChatSources([]);
    setChatResolved(false);
    setChatOpen(true);
  };

  const sendChatMessage = async event => {
    event?.preventDefault();
    const message = chatInput.trim();
    if (!message || chatSending) return;

    const nextMessages = [...chatMessages, { role: "user", content: message }];
    setChatMessages(nextMessages);
    setChatInput("");
    setChatSending(true);
    setChatError("");

    try {
      const response = await api.post("/ai-assistant/chat", {
        title: form.title.trim(),
        description: form.description.trim(),
        messages: nextMessages.slice(-10),
      });
      setChatMessages(current => [
        ...current,
        { role: "assistant", content: response.data.reply },
      ]);
      setChatSources(Array.isArray(response.data.sources) ? response.data.sources : []);
    } catch (err) {
      // Keep the employee's message in the transcript so they can retry.
      setChatError(
        err.response?.data?.detail ||
        "The AI assistant is temporarily unavailable. You can still create a support ticket."
      );
    } finally {
      setChatSending(false);
    }
  };

  const createTicketFromChat = async () => {
    if (handoffCreating) return;
    const confirmed = window.confirm(
      "Create a support ticket for the IT team? Your issue details and troubleshooting conversation will be included."
    );
    if (!confirmed) return;

    const transcript = chatMessages
      .map(item => `${item.role === "user" ? "Employee" : "AI Assistant"}: ${item.content}`)
      .join("\n\n");
    const handoffDescription = [
      form.description.trim(),
      "",
      "AI troubleshooting conversation:",
      transcript || "No additional chat messages were exchanged.",
      "",
      "Employee requested human IT support because the issue remains unresolved.",
    ].join("\n").slice(0, 12000);

    setHandoffCreating(true);
    setFormError("");
    try {
      const response = await api.post("/tickets/", {
        ...form,
        title: form.title.trim(),
        description: handoffDescription,
      });
      setCreatedTicket(response.data);
      setChatOpen(false);
      setChatMessages([]);
      setChatSources([]);
      setChatResolved(false);
      setForm(initialForm);
      setAiSuggestion(null);
      setAiError("");
      setAiTroubleshootResult(null);
      setAiTroubleshootError("");
      try {
        await onRefresh();
      } catch {
        // Keep ticket confirmation visible if refresh fails.
      }
    } catch (err) {
      setChatError(err.response?.data?.detail || "Unable to create the support ticket.");
    } finally {
      setHandoffCreating(false);
    }
  };

  const createTicket = async event => {
    event.preventDefault();
    setCreating(true);
    setFormError("");
    try {
      const response = await api.post("/tickets/", form);
      setCreatedTicket(response.data);
      setForm(initialForm);
      setAiSuggestion(null);
      setAiError("");
      setAiTroubleshootResult(null);
      setAiTroubleshootError("");
      // Ticket creation has succeeded even if refreshing the list later fails.
      try {
        await onRefresh();
      } catch {
        // Keep the success confirmation visible; the user can refresh the list.
      }
    } catch (err) {
      setFormError(err.response?.data?.detail || "Ticket could not be created.");
    } finally {
      setCreating(false);
    }
  };

  const toggleComments = async ticketId => {
    const willOpen = !openComments[ticketId];
    setOpenComments(current => ({ ...current, [ticketId]: willOpen }));
    if (willOpen && !comments[ticketId]) {
      try {
        const response = await api.get(`/tickets/${ticketId}/comments`);
        setComments(current => ({ ...current, [ticketId]: response.data }));
      } catch {
        setComments(current => ({ ...current, [ticketId]: [] }));
      }
    }
  };

  const sendComment = async ticketId => {
    const message = (drafts[ticketId] || "").trim();
    if (!message) return;
    setBusy(current => ({ ...current, [`comment-${ticketId}`]: true }));
    try {
      await api.post(`/tickets/${ticketId}/comments`, { message });
      const response = await api.get(`/tickets/${ticketId}/comments`);
      setComments(current => ({ ...current, [ticketId]: response.data }));
      setDrafts(current => ({ ...current, [ticketId]: "" }));
      await onRefresh();
    } catch (err) {
      window.alert(err.response?.data?.detail || "Unable to send comment.");
    } finally {
      setBusy(current => ({ ...current, [`comment-${ticketId}`]: false }));
    }
  };

  const changeStatus = async (ticketId, status) => {
    setBusy(current => ({ ...current, [ticketId]: true }));
    try {
      await api.patch(`/tickets/${ticketId}/status`, { status });
      await onRefresh();
      if (comments[ticketId]) {
        const response = await api.get(`/tickets/${ticketId}/comments`);
        setComments(current => ({ ...current, [ticketId]: response.data }));
      }
    } catch (err) {
      window.alert(err.response?.data?.detail || "Unable to update ticket status.");
    } finally {
      setBusy(current => ({ ...current, [ticketId]: false }));
    }
  };

  return (
    <div className="space-y-6">
      {chatResolved && <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-200">Glad we could help! No support ticket was created.</div>}

      {chatOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/85 p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ai-chat-title"
        >
          <section className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-cyan-500/30 bg-[#111B2E] shadow-2xl">
            <header className="flex items-center justify-between border-b border-slate-700 px-4 py-4 sm:px-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300">
                  <Bot size={22}/>
                </div>
                <div>
                  <h2 id="ai-chat-title" className="font-semibold text-white">Smart IT AI Assistant</h2>
                  <p className="text-xs text-slate-400">Groq-powered · Knowledge Base assisted</p>
                </div>
              </div>
              <button type="button" onClick={() => setChatOpen(false)} aria-label="Close chat" className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white">
                <X size={19}/>
              </button>
            </header>

            <div className="border-b border-slate-800 bg-slate-900/40 px-4 py-3 sm:px-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-cyan-300">Current issue</p>
              <p className="mt-1 text-sm font-medium text-slate-100">{form.title}</p>
              <p className="mt-1 line-clamp-2 text-xs text-slate-400">{form.description}</p>
            </div>

            <div className="min-h-[260px] flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
              <div className="max-w-[90%] rounded-2xl rounded-tl-sm border border-cyan-500/20 bg-cyan-500/10 p-3 text-sm leading-6 text-slate-200">
                Hi! I'm your Smart IT Assistant. I'll help you troubleshoot this issue step by step using our published IT Knowledge Base where relevant. Tell me what you've already tried or answer my follow-up questions. Please don't share passwords or security codes.
              </div>

              {chatMessages.map((item, index) => (
                <div key={`${index}-${item.role}`} className={`flex ${item.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[90%] whitespace-pre-wrap rounded-2xl p-3 text-sm leading-6 ${
                    item.role === "user"
                      ? "rounded-tr-sm bg-violet-600/90 text-white"
                      : "rounded-tl-sm border border-cyan-500/20 bg-cyan-500/10 text-slate-200"
                  }`}>
                    {item.content}
                  </div>
                </div>
              ))}

              {chatSending && (
                <div className="flex items-center gap-2 text-xs text-cyan-300">
                  <RefreshCw size={14} className="animate-spin"/> Assistant is thinking...
                </div>
              )}

              {chatError && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
                  {chatError}
                </div>
              )}

              {chatSources.length > 0 && (
                <div className="rounded-xl border border-slate-700 bg-slate-900/60 p-3">
                  <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-cyan-300">
                    <BookOpen size={14}/> Related Knowledge Base articles
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {chatSources.map(source => (
                      <button
                        type="button"
                        key={source.id}
                        onClick={() => setSelectedGuide(source)}
                        className="rounded-lg border border-slate-700 px-3 py-2 text-left text-xs text-slate-200 hover:border-cyan-500/50"
                      >
                        {source.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <form onSubmit={sendChatMessage} className="border-t border-slate-700 bg-slate-900/50 p-3 sm:p-4">
              <div className="flex items-end gap-2">
                <textarea
                  value={chatInput}
                  onChange={event => setChatInput(event.target.value)}
                  onKeyDown={event => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      sendChatMessage();
                    }
                  }}
                  rows={2}
                  maxLength={2000}
                  placeholder="Describe what happened or answer the assistant..."
                  className="min-h-[48px] min-w-0 flex-1 resize-y rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-sm text-white outline-none focus:border-cyan-500"
                />
                <button
                  type="submit"
                  disabled={chatSending || !chatInput.trim()}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-cyan-600 px-4 text-sm font-semibold text-white hover:bg-cyan-500 disabled:opacity-40"
                >
                  <Send size={15}/> Send
                </button>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-slate-500">AI suggestions should be reviewed. Don't share credentials or confidential secrets.</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => { setChatResolved(true); setChatOpen(false); }}
                    disabled={chatSending || chatMessages.length === 0}
                    className="rounded-lg border border-emerald-500/40 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/10 disabled:opacity-40"
                  >
                    <CheckCircle2 size={13} className="mr-1 inline"/> Issue resolved
                  </button>
                  <button
                    type="button"
                    onClick={createTicketFromChat}
                    disabled={handoffCreating}
                    className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-3 py-2 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-50"
                  >
                    {handoffCreating ? <RefreshCw size={13} className="animate-spin"/> : <Headphones size={13}/>}
                    {handoffCreating ? "Creating ticket..." : "Get help from a technician"}
                  </button>
                </div>
              </div>
            </form>
          </section>
        </div>
      )}

      {selectedGuide && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/80 p-4" role="dialog" aria-modal="true">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-cyan-500/30 bg-[#111B2E] p-6">
            <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase text-cyan-300">{selectedGuide.category} · Knowledge Base</p><h3 className="mt-2 text-xl font-bold text-white">{selectedGuide.title}</h3><p className="mt-2 text-sm text-slate-400">{selectedGuide.summary}</p></div><button type="button" onClick={() => setSelectedGuide(null)} className="rounded-lg px-3 py-2 text-slate-400 hover:bg-slate-800">Close</button></div>
            <div className="mt-5 whitespace-pre-wrap text-sm leading-7 text-slate-200">{selectedGuide.content}</div>
            <button type="button" onClick={() => setSelectedGuide(null)} className="mt-6 w-full rounded-xl bg-cyan-600 px-4 py-3 text-sm font-semibold text-white hover:bg-cyan-500">Back to ticket</button>
          </div>
        </div>
      )}

      {selectedDescription && (
        <div
          className="fixed inset-0 z-[140] flex items-center justify-center bg-slate-950/85 p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ticket-description-title"
          onMouseDown={event => {
            if (event.target === event.currentTarget) setSelectedDescription(null);
          }}
        >
          <section className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-violet-500/30 bg-[#111B2E] shadow-2xl">
            <header className="flex items-center justify-between gap-3 border-b border-slate-700 px-4 py-4 sm:px-5">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-violet-300">Ticket description</p>
                <h3 id="ticket-description-title" className="mt-1 truncate font-semibold text-white">{selectedDescription.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDescription(null)}
                aria-label="Close full description"
                className="shrink-0 rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X size={19}/>
              </button>
            </header>
            <div className="overflow-y-auto px-4 py-5 sm:px-6">
              <div className="whitespace-pre-wrap break-words text-sm leading-7 text-slate-200">{selectedDescription.description}</div>
            </div>
            <footer className="border-t border-slate-700 p-3 sm:px-5">
              <button
                type="button"
                onClick={() => setSelectedDescription(null)}
                className="w-full rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-500"
              >
                Close
              </button>
            </footer>
          </section>
        </div>
      )}

      {createdTicket && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ticket-created-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-emerald-500/30 bg-[#111B2E] p-6 shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15">
              <CheckCircle2 className="text-emerald-400" size={30} />
            </div>
            <h3 id="ticket-created-title" className="mt-4 text-center text-xl font-bold text-white">
              Ticket Created Successfully!
            </h3>
            <p className="mt-2 text-center text-sm text-slate-400">
              Your IT support request has been submitted.
            </p>
            <div className="mt-5 rounded-xl border border-slate-700 bg-slate-900/70 p-4 text-center">
              <p className="text-xs uppercase tracking-wide text-slate-500">Ticket ID</p>
              <p className="mt-1 text-2xl font-bold text-emerald-300">
                #{createdTicket.id}
              </p>
              <p className="mt-2 text-sm capitalize text-slate-300">
                Status: {createdTicket.status?.replaceAll("_", " ") || "Open"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCreatedTicket(null)}
              className="mt-5 w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-500"
            >
              Done
            </button>
          </div>
        </div>
      )}


      {role === "employee" && view !== "list" && (
        <section className="rounded-2xl border border-slate-800 bg-[#111B2E] p-5">
          <div className="mb-4 flex items-center gap-2">
            <PlusCircle className="text-violet-400" size={20}/>
            <div>
              <h2 className="text-xl font-semibold">Create Support Ticket</h2>
              <p className="text-sm text-slate-400">Describe your IT issue and submit a support request.</p>
            </div>
          </div>
          <form onSubmit={createTicket} className="grid gap-4 md:grid-cols-2">
            <input required minLength={5} maxLength={150} value={form.title} onChange={e => updateForm("title", e.target.value)} placeholder="Ticket title" className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white outline-none focus:border-violet-500 md:col-span-2"/>
            <textarea required minLength={10} rows={4} value={form.description} onChange={e => updateForm("description", e.target.value)} placeholder="Explain the issue in detail..." className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white outline-none focus:border-violet-500 md:col-span-2"/>
            {`${form.title} ${form.description}`.trim().length >= 8 && <div className="md:col-span-2 rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-4">
              <div className="flex items-center justify-between gap-2"><div><p className="text-sm font-semibold text-cyan-200">Related Knowledge Base guides</p><p className="mt-1 text-xs text-slate-400">You may find a quick solution before submitting your ticket.</p></div>{knowledgeLoading && <RefreshCw size={16} className="animate-spin text-cyan-300"/>}</div>
              {knowledgeLoading ? (
                <p className="mt-3 text-xs text-slate-400">Searching published guides...</p>
              ) : knowledgeSuggestions.length > 0 ? (
                <div className="mt-3 grid gap-2">{knowledgeSuggestions.map(article => <button type="button" key={article.id} onClick={() => setSelectedGuide(article)} className="rounded-lg border border-slate-700 bg-slate-900/70 p-3 text-left hover:border-cyan-500/40"><span className="text-xs font-semibold uppercase text-cyan-300">{article.category}</span><span className="mt-1 block text-sm font-medium text-slate-100">{article.title}</span><span className="mt-1 block text-xs text-slate-400">{article.summary}</span></button>)}</div>
              ) : (
                <p className="mt-3 text-xs text-slate-400">No closely related published guide found. You can continue creating your ticket.</p>
              )}
            </div>}
            <div className="md:col-span-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={getAICategorySuggestion}
                disabled={aiPredicting || form.title.trim().length < 5 || form.description.trim().length < 10}
                className="inline-flex items-center gap-2 rounded-xl border border-violet-500/50 bg-violet-500/10 px-4 py-2.5 text-sm font-semibold text-violet-200 hover:bg-violet-500/20 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {aiPredicting ? <RefreshCw size={15} className="animate-spin"/> : <span>✦</span>}
                {aiPredicting ? "Analysing ticket..." : "Suggest Category with AI"}
              </button>
              <span className="text-xs text-slate-500">AI category suggestion only. You remain in control.</span>
              <button
                type="button"
                onClick={getAIResolution}
                disabled={aiTroubleshooting || form.title.trim().length < 5 || form.description.trim().length < 10}
                className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/50 bg-cyan-500/10 px-4 py-2.5 text-sm font-semibold text-cyan-200 hover:bg-cyan-500/20 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {aiTroubleshooting ? <RefreshCw size={15} className="animate-spin"/> : <Sparkles size={15}/>}
                {aiTroubleshooting ? "Finding a solution..." : "AI Troubleshooting"}
              </button>
              <button
                type="button"
                onClick={openAIChat}
                disabled={form.title.trim().length < 5 || form.description.trim().length < 10}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/50 bg-emerald-500/10 px-4 py-2.5 text-sm font-semibold text-emerald-200 hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <MessageSquare size={15}/> Chat with AI Assistant
              </button>
            </div>

            {aiSuggestion && (
              <div className="md:col-span-2 rounded-xl border border-violet-500/30 bg-violet-500/10 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-violet-200">AI category suggestion: <span className="capitalize">{aiSuggestion.category}</span></p>
                    <p className="mt-1 text-xs text-slate-400">
                      Model score: {(aiSuggestion.confidence * 100).toFixed(1)}% · {aiSuggestion.model_version}
                    </p>
                    <p className="mt-1 text-xs text-amber-300">
                      {aiSuggestion.is_confident ? "Review the suggestion before applying it." : "Low-confidence suggestion. Please review carefully or choose manually."}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateForm("category", aiSuggestion.category)}
                    className="rounded-lg bg-violet-600 px-3 py-2 text-sm font-semibold text-white hover:bg-violet-500"
                  >
                    Use suggestion
                  </button>
                </div>
              </div>
            )}
            {aiTroubleshootError && (
              <p className="md:col-span-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
                {aiTroubleshootError}
              </p>
            )}

            {aiTroubleshootResult && (
              <div className="md:col-span-2 rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-cyan-200">
                    <Sparkles size={16}/> AI Troubleshooting Guidance
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-medium ${
                    aiTroubleshootResult.grounded
                      ? "bg-emerald-500/10 text-emerald-300"
                      : "bg-amber-500/10 text-amber-300"
                  }`}>
                    {aiTroubleshootResult.grounded ? "Knowledge Base grounded" : "General guidance"}
                  </span>
                </div>
                <div className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-200">
                  {aiTroubleshootResult.answer}
                </div>
                {Array.isArray(aiTroubleshootResult.sources) && aiTroubleshootResult.sources.length > 0 && (
                  <div className="mt-4 border-t border-slate-700 pt-3">
                    <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-cyan-300">
                      <BookOpen size={14}/> Knowledge Base references
                    </p>
                    <div className="grid gap-2">
                      {aiTroubleshootResult.sources.map(source => (
                        <button
                          type="button"
                          key={source.id}
                          onClick={() => setSelectedGuide(source)}
                          className="rounded-lg border border-slate-700 bg-slate-900/70 p-3 text-left hover:border-cyan-500/40"
                        >
                          <span className="block text-sm font-medium text-slate-100">{source.title}</span>
                          <span className="mt-1 block text-xs text-slate-400">
                            Article #{source.id} · {source.category} · {source.summary}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <p className="mt-3 text-xs text-slate-500">
                  Review the guidance before following it. For privileged or unresolved issues, contact IT and submit a support ticket.
                </p>
              </div>
            )}

            {aiError && <p className="md:col-span-2 text-sm text-amber-300">{aiError}</p>}
            <select value={form.category} onChange={e => updateForm("category", e.target.value)} className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white">
              {["hardware", "software", "network", "account", "security", "other"].map(x => <option key={x} value={x}>{x[0].toUpperCase()+x.slice(1)}</option>)}
            </select>
            <select value={form.priority} onChange={e => updateForm("priority", e.target.value)} className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white">
              {["low", "medium", "high", "critical"].map(x => <option key={x} value={x}>{x[0].toUpperCase()+x.slice(1)} Priority</option>)}
            </select>
            {formError && <p className="text-sm text-red-400 md:col-span-2">{formError}</p>}
            <div className="md:col-span-2">
              <button disabled={creating} className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50">
                {creating ? <RefreshCw size={16} className="animate-spin"/> : <PlusCircle size={16}/>}
                {creating ? "Creating..." : "Submit Ticket"}
              </button>
            </div>
          </form>
        </section>
      )}

      {view !== "create" && <section className="rounded-2xl border border-slate-800 bg-[#111B2E] p-5">
        <div className="mb-5">
          <h2 className="text-xl font-semibold">{role === "employee" ? "My Support Tickets" : "Assigned Work Items"}</h2>
          <p className="mt-1 text-sm text-slate-400">Review ticket details, communicate with the requester and manage progress.</p>
        </div>
        {error && <p className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">{error}</p>}
        {loading ? <div className="py-10 text-center text-slate-400">Loading tickets...</div> :
          tickets.length === 0 ? <div className="py-10 text-center text-slate-400">{role === "technician" ? "No tickets match this filter. Try another status or refresh the queue." : "No tickets yet. Create your first support ticket above."}</div> :
          <div className="space-y-5">
            {tickets.map(ticket => (
              <article key={ticket.id} className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-white">{ticket.title}</h3>
                    <p className="mt-1 text-xs text-slate-500">Ticket #{ticket.id} · {ticket.category}</p>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="rounded-lg bg-violet-500/10 px-3 py-2 capitalize text-violet-300">{ticket.priority} priority</span>
                    <span className="rounded-lg bg-slate-700/70 px-3 py-2 capitalize text-slate-200">{ticket.status?.replaceAll("_", " ")}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDescription({ title: ticket.title, description: ticket.description || "No description provided." })}
                  className="my-4 block w-full rounded-lg text-left text-sm text-slate-300 transition hover:text-white focus:outline-none focus:ring-2 focus:ring-violet-500/70"
                  aria-label={`View full description for ticket ${ticket.id}`}
                  title="Click to view full description"
                >
                  <span className="line-clamp-2 whitespace-pre-wrap break-words">{ticket.description || "No description provided."}</span>
                  <span className="mt-1 inline-block text-xs font-medium text-violet-300">View full description</span>
                </button>
                {role === "employee" && (
                  <div className="mb-4 flex items-center gap-3 rounded-xl border border-slate-700/70 bg-slate-800/40 p-3">
                    <UserRound size={20} className="text-violet-400"/>
                    <div><p className="text-xs text-slate-400">Assigned Technician</p><p className="text-sm font-medium text-white">{ticket.technician?.full_name || "Not Assigned Yet"}</p></div>
                  </div>
                )}
                <SLAStatus ticket={ticket}/>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button onClick={() => toggleComments(ticket.id)} className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-200 hover:bg-slate-800">
                    <MessageSquare size={16}/>{openComments[ticket.id] ? "Hide discussion" : "Comments"}
                  </button>
                  {role === "technician" && ticket.status === "open" && <button disabled={busy[ticket.id]} onClick={() => changeStatus(ticket.id, "in_progress")} className="rounded-lg bg-blue-600/90 px-3 py-2 text-sm font-medium hover:bg-blue-500 disabled:opacity-50">Start Work</button>}
                  {role === "technician" && ticket.status === "in_progress" && <>
                    <button disabled={busy[ticket.id]} onClick={() => changeStatus(ticket.id, "on_hold")} className="inline-flex items-center gap-2 rounded-lg bg-amber-600/90 px-3 py-2 text-sm font-medium hover:bg-amber-500 disabled:opacity-50"><Clock3 size={15}/> Put On Hold</button>
                    <button disabled={busy[ticket.id]} onClick={() => changeStatus(ticket.id, "resolved")} className="inline-flex items-center gap-2 rounded-lg bg-emerald-600/90 px-3 py-2 text-sm font-medium hover:bg-emerald-500 disabled:opacity-50"><CheckCircle2 size={15}/> Mark Resolved</button>
                  </>}
                  {role === "technician" && ticket.status === "on_hold" && <>
                    <button disabled={busy[ticket.id]} onClick={() => changeStatus(ticket.id, "in_progress")} className="rounded-lg bg-blue-600/90 px-3 py-2 text-sm font-medium hover:bg-blue-500 disabled:opacity-50">Resume Work</button>
                    <button disabled={busy[ticket.id]} onClick={() => changeStatus(ticket.id, "resolved")} className="rounded-lg bg-emerald-600/90 px-3 py-2 text-sm font-medium hover:bg-emerald-500 disabled:opacity-50">Mark Resolved</button>
                  </>}
                  {role === "employee" && ticket.status === "resolved" && <>
                    <button disabled={busy[ticket.id]} onClick={() => changeStatus(ticket.id, "closed")} className="inline-flex items-center gap-2 rounded-lg bg-emerald-600/90 px-3 py-2 text-sm font-medium hover:bg-emerald-500 disabled:opacity-50"><CheckCircle2 size={15}/> Confirm & Close</button>
                    <button disabled={busy[ticket.id]} onClick={() => changeStatus(ticket.id, "in_progress")} className="inline-flex items-center gap-2 rounded-lg border border-amber-500/40 px-3 py-2 text-sm text-amber-300 hover:bg-amber-500/10 disabled:opacity-50"><RotateCcw size={15}/> Reopen Issue</button>
                  </>}
                </div>
                {openComments[ticket.id] && (
                  <div className="mt-4 rounded-xl border border-slate-700 bg-slate-950/70 p-4">
                    <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white"><MessageSquare size={16}/> Ticket Discussion</h4>
                    <div className="max-h-64 space-y-3 overflow-y-auto">
                      {(comments[ticket.id] || []).length === 0 ? <p className="text-sm text-slate-500">No comments yet. Start the conversation.</p> :
                        comments[ticket.id].map(comment => <div key={comment.id} className="rounded-lg bg-slate-800/80 p-3">
                          <p className="whitespace-pre-wrap text-sm text-slate-200">{comment.message}</p>
                          <p className="mt-2 text-xs text-slate-500">User #{comment.user_id} · {comment.created_at ? new Date(comment.created_at).toLocaleString() : ""}</p>
                        </div>)}
                    </div>
                    <div className="mt-3 flex gap-2">
                      <input value={drafts[ticket.id] || ""} onChange={e => setDrafts(current => ({...current, [ticket.id]: e.target.value}))} onKeyDown={e => { if (e.key === "Enter") sendComment(ticket.id); }} placeholder="Write a comment..." className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-violet-500"/>
                      <button disabled={busy[`comment-${ticket.id}`] || !(drafts[ticket.id] || "").trim()} onClick={() => sendComment(ticket.id)} className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-3 py-2 text-sm text-white disabled:opacity-40"><Send size={15}/> Send</button>
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>
        }
      </section>}
    </div>
  );
}

export default TicketWorkspace;
