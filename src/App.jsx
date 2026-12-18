import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import {
  NavLink,
  Route,
  Routes,
  useLocation,
  Navigate,
} from "react-router-dom";
import {
  Activity,
  ArrowUp,
  Bot,
  Check,
  ChevronDown,
  CircleHelp,
  CloudUpload,
  File,
  FileText,
  FolderOpen,
  LayoutDashboard,
  Menu,
  MessageSquare,
  MoreHorizontal,
  Plus,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  UserRound,
  X,
  Zap,
  LogOut,
  Square,
} from "lucide-react";
import {
  chatApi,
  documentApi,
  dashboardApi,
  settingsApi,
} from "./services/api";
import { useAuth } from "./context/AuthContext";
import { toast } from "sonner";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ProtectedRoute from "./components/ProtectedRoute";
import DocumentRow from "./components/DocumentRow";

// ---------- Helpers ----------
function formatSize(bytes) {
  if (!bytes && bytes !== 0) return "-";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function formatDate(iso) {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function timeAgo(iso) {
  if (!iso) return "";
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  return `${days}d ago`;
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function getInitials(name = "") {
  return (
    name
      .split(" ")
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "AS"
  );
}

// ---------- Global Hook: Documents + Authenticated Profile ----------
function useWorkspace(user) {
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const hasFetched = useRef(false);

  const refreshDocs = useCallback(async () => {
    if (!user) {
      setDocs([]);
      setLoading(false);
      return;
    }

    // StrictMode me double call rokne ke liye
    if (hasFetched.current) return;
    hasFetched.current = true;

    try {
      const res = await documentApi.list();
      const payload = res.data?.data ?? res.data;
      setDocs(Array.isArray(payload) ? payload : []);
    } catch (error) {
      // 401 aaye to matlab login nahi hai, usko error mat samjho
      if (error.response?.status !== 401) {
        console.error("Documents loading failed:", error);
      }
      setDocs([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refreshDocs();
  }, [refreshDocs]);

  return { docs, setDocs, profile: user, loading, refreshDocs };
}

const navItems = [
  { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/chat", label: "AI Assistant", icon: MessageSquare },
  { to: "/documents", label: "My Documents", icon: FolderOpen },
  { to: "/settings", label: "Settings", icon: Settings },
];

const titleMap = {
  "/": "Overview",
  "/chat": "AI Assistant",
  "/documents": "My Documents",
  "/settings": "Settings",
};

// ---------- Sidebar ----------
function Sidebar({
  mobileOpen,
  close,
  docsCount,
  profile,
  onLogout,
  loggingOut,
}) {
  return (
    <>
      {mobileOpen && (
        <button
          className="mobile-scrim"
          onClick={close}
          aria-label="Close menu"
        />
      )}
      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">
            <Sparkles size={20} />
          </div>
          <span>documind</span>
          <button className="mobile-close" onClick={close}>
            <X size={19} />
          </button>
        </div>
        <div className="workspace-label">WORKSPACE</div>
        <div className="workspace-switch">
          <div className="workspace-avatar">
            {getInitials(profile?.name)[0]}
          </div>
          <div>
            <b>{profile?.workspace || "Acme Workspace"}</b>
            <small>{profile?.plan || "Free plan"}</small>
          </div>
          <ChevronDown size={16} />
        </div>
        <div className="nav-label">MENU</div>
        <nav className="side-nav">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={close}
              className={({ isActive }) =>
                `nav-link ${isActive ? "active" : ""}`
              }
            >
              <Icon size={18} />
              <span>{label}</span>
              {label === "My Documents" && (
                <span className="nav-count">{docsCount}</span>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon">
              <CircleHelp size={17} />
            </div>
            <b>Need a hand?</b>
            <p>Explore tips to get the most out of DocuMind.</p>
            <button>
              Visit Help Center <ArrowUp size={13} />
            </button>
          </div>
          <div className="profile">
            <div className="profile-avatar">{getInitials(profile?.name)}</div>
            <div className="profile-info">
              <b>{profile?.name || "User"}</b>
              <small>{profile?.email || "Personal workspace"}</small>
            </div>
            <button
              type="button"
              className="row-action logout-action"
              title="Logout"
              aria-label="Logout"
              onClick={onLogout}
              disabled={loggingOut}
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}

function Header({ title, onMenu, profile }) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <button className="menu-button" onClick={onMenu}>
          <Menu size={20} />
        </button>
        <span className="breadcrumb-muted">Workspace</span>
        <span className="crumb-sep">/</span>
        <b>{title}</b>
      </div>
      <div className="topbar-right">
        <div className="status-pill">
          <span /> All systems operational
        </div>
        <button className="icon-button" title="Help">
          <CircleHelp size={18} />
        </button>
        <div className="top-avatar">{getInitials(profile?.name)}</div>
      </div>
    </header>
  );
}

function PageHeading({ eyebrow, title, subtitle, action }) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

// ---------- DASHBOARD - FULLY DYNAMIC ----------
function Dashboard({ docs, profile }) {
  const [stats, setStats] = useState(null);
  const [activity, setActivity] = useState([]);
  const [loading, setLoading] = useState(true);

 useEffect(() => {
  let cancelled = false;
  const controller = new AbortController();

  setLoading(true);

  dashboardApi
    .get({ signal: controller.signal })
    .then((res) => {
      if (cancelled) return;
      const d = res.data.data || res.data;
      setStats(d);
      setActivity(d.recent_activity || []);
    })
    .catch((err) => {
      if (cancelled || err.name === "CanceledError" || err.name === "AbortError") return;
      // API fail ho to docs se fallback data dikhao
      setStats({
        total_documents: docs.length,
        questions_asked: 0,
        ai_responses: 0,
        coverage: 0,
      });
      setActivity(docs.slice(0, 3).map((d) => ({ ...d, type: "document" })));
    })
    .finally(() => {
      if (!cancelled) setLoading(false);
    });

  return () => {
    cancelled = true;
    controller.abort();
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, []); // yahan [docs] mat rakho
  const firstName = profile?.name?.split(" ")[0] || "there";

  return (
    <div className="page-content">
      <PageHeading
        eyebrow="YOUR WORKSPACE"
        title={`${getGreeting()}, ${firstName} 👋`}
        subtitle="Here's what's happening with your documents today."
        action={
          <NavLink to="/chat" className="primary-btn">
            <Sparkles size={16} /> Ask AI
          </NavLink>
        }
      />
      <div className="stats-grid">
        <StatCard
          icon={FileText}
          tint="purple"
          label="Total documents"
          value={loading ? "..." : (stats?.total_documents ?? docs.length)}
          change="Ready for AI search"
        />
        <StatCard
          icon={MessageSquare}
          tint="blue"
          label="Questions asked"
          value={loading ? "..." : (stats?.questions_asked ?? 0)}
          change="Across all conversations"
        />
        <StatCard
          icon={Zap}
          tint="amber"
          label="AI responses"
          value={loading ? "..." : (stats?.ai_responses ?? 0)}
          change="Across all conversations"
        />
        <StatCard
          icon={Activity}
          tint="green"
          label="Knowledge coverage"
          value={loading ? "..." : `${stats?.coverage ?? 0}%`}
          change="Your workspace index"
        />
      </div>

      <div className="dashboard-grid">
        <section className="panel welcome-panel">
          <div className="welcome-copy">
            <div className="welcome-chip">
              <Sparkles size={13} /> YOUR AI WORKSPACE
            </div>
            <h2>
              Answers are hiding
              <br />
              in your documents.
            </h2>
            <p>
              Upload your files and let AI find the information you need. Ask
              questions in plain language and get answers grounded in your
              content.
            </p>
            <div className="welcome-actions">
              <NavLink to="/documents" className="white-btn">
                <UploadCloud size={16} /> Upload documents
              </NavLink>
              <NavLink to="/chat" className="text-btn-light">
                Start a conversation <ArrowUp size={14} />
              </NavLink>
            </div>
          </div>
          <div className="welcome-art">
            <div className="art-orbit orbit-one" />
            <div className="art-orbit orbit-two" />
            <div className="art-doc">
              <FileText size={42} />
              <span>PDF</span>
            </div>
            <div className="art-spark">
              <Sparkles size={23} />
            </div>
          </div>
        </section>

        <section className="panel activity-panel">
          <div className="panel-heading">
            <div>
              <h3>Recent activity</h3>
              <p>Latest updates in your workspace</p>
            </div>
            <button className="subtle-icon">
              <MoreHorizontal size={19} />
            </button>
          </div>
          <div className="activity-list">
            {activity.length === 0 && (
              <p style={{ padding: 16, color: "#666" }}>
                No activity yet. Upload your first document.
              </p>
            )}
            {activity.map((a, i) => (
              <ActivityRow
                key={a.id || i}
                icon={a.type === "chat" ? MessageSquare : FileText}
                tint={a.type === "chat" ? "blue" : "purple"}
                title={a.title || a.name}
                desc={a.desc || `${a.status || "Document"} • ${a.name || ""}`}
                time={timeAgo(a.created_at)}
              />
            ))}
          </div>
          <NavLink className="panel-footer-link" to="/documents">
            View all documents <ArrowUp size={13} />
          </NavLink>
        </section>
      </div>

      <section className="panel quick-panel">
        <div className="panel-heading">
          <div>
            <h3>Get started</h3>
            <p>Make your knowledge work for you</p>
          </div>
        </div>
        <div className="quick-grid">
          <QuickItem
            n="01"
            icon={CloudUpload}
            title="Upload your files"
            desc="Add PDFs, Word docs or text files to your knowledge base."
            to="/documents"
          />
          <QuickItem
            n="02"
            icon={MessageSquare}
            title="Ask your documents"
            desc="Get clear answers with references to your source files."
            to="/chat"
          />
          <QuickItem
            n="03"
            icon={ShieldCheck}
            title="Review your sources"
            desc="Check indexed files and manage your workspace."
            to="/documents"
          />
        </div>
      </section>
    </div>
  );
}

function StatCard({ icon: Icon, tint, label, value, change }) {
  return (
    <div className="stat-card">
      <div className={`stat-icon ${tint}`}>
        <Icon size={19} />
      </div>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-change">{change}</div>
    </div>
  );
}
function ActivityRow({ icon: Icon, tint, title, desc, time }) {
  return (
    <div className="activity-row">
      <div className={`mini-icon ${tint}`}>
        <Icon size={16} />
      </div>
      <div className="activity-text">
        <b>{title}</b>
        <small>{desc}</small>
      </div>
      <time>{time}</time>
    </div>
  );
}
function QuickItem({ n, icon: Icon, title, desc, to }) {
  return (
    <NavLink to={to} className="quick-item">
      <div className="quick-top">
        <span>{n}</span>
        <Icon size={19} />
      </div>
      <b>{title}</b>
      <p>{desc}</p>
      <div className="quick-arrow">
        <ArrowUp size={14} />
      </div>
    </NavLink>
  );
}

// ---------- DOCUMENTS - FULLY DYNAMIC ----------
function Documents({ docs, setDocs, refreshDocs }) {
  const inputRef = useRef(null);
  const [query, setQuery] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [notice, setNotice] = useState("");
  const [deletingId, setDeletingId] = useState(null);

  async function handleFiles(fileList) {
    const selected = Array.from(fileList || []);
    if (!selected.length) return;
    setUploading(true);
    setNotice("");
    for (const file of selected) {
      const tempId = `temp-${Date.now()}-${Math.random()}`;
      const tempDoc = {
        id: tempId,
        name: file.name,
        type: file.name.split(".").pop()?.toUpperCase(),
        size: file.size,
        status: "Uploading",
        created_at: new Date().toISOString(),
      };
      setDocs((prev) => [tempDoc, ...prev]);
      try {
        const res = await documentApi.upload(file, (progress) => {
          setUploadProgress({ name: file.name, ...progress });
        });
        const saved =
          res.data?.data ||
          res.data?.document?.data ||
          res.data?.document ||
          res.data;
        setDocs((prev) => prev.map((d) => (d.id === tempId ? saved : d)));
      } catch (err) {
        setDocs((prev) => prev.filter((d) => d.id !== tempId));
        setNotice(
          err.response?.data?.message ||
            "Upload failed. Laravel API check karo - CORS / storage / validation.",
        );
      }
    }
    setUploading(false);
    setUploadProgress(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function handleDelete(id) {
    if (!window.confirm("Is document ko delete karna hai?")) return;
    setDeletingId(id);
    try {
      if (!String(id).startsWith("temp-")) await documentApi.delete(id);
      setDocs((prev) => prev.filter((d) => d.id !== id));
    } catch {
      setNotice("Delete failed. Laravel API se connect nahi ho paya.");
    } finally {
      setDeletingId(null);
    }
  }

  // FIXED: setFiltered ki jagah setDocs use kiya hai
  const handleStatusChange = useCallback(
    (id, newStatus) => {
      if (newStatus === "deleted") {
        setDocs((prev) => prev.filter((d) => d.id !== id));
        return;
      }
      setDocs((prev) =>
        prev.map((d) => (d.id === id ? { ...d, status: newStatus } : d)),
      );
    },
    [setDocs],
  );

  const filtered = docs.filter((d) =>
    d.name?.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div className="page-content">
      <PageHeading
        eyebrow="KNOWLEDGE BASE"
        title="My Documents"
        subtitle="Manage the files your AI assistant uses to answer questions."
        action={
          <button
            className="primary-btn"
            onClick={() => inputRef.current?.click()}
          >
            <Plus size={17} /> Add documents
          </button>
        }
      />
      {notice && (
        <div className="notice">
          <CircleHelp size={16} />
          {notice}
          <button onClick={() => setNotice("")}>
            <X size={15} />
          </button>
        </div>
      )}
      <div
        className="upload-zone"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handleFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
      >
        <input
          ref={inputRef}
          type="file"
          hidden
          multiple
          accept=".pdf,.docx,.txt,.md"
          onChange={(e) => handleFiles(e.target.files)}
        />
        <div className="upload-icon">
          <CloudUpload size={25} />
        </div>
        <h3>
          {uploading
            ? "Uploading your files…"
            : "Drop your files here, or browse"}
        </h3>
        <p>
          Supported formats: PDF, DOCX, TXT and MD · Max 100 MB per file ·
          Resumable 2 MB chunks
        </p>
        {uploadProgress && (
          <div className="upload-progress" role="status" aria-live="polite">
            <div className="upload-progress-label">
              <span>{uploadProgress.name}</span>
              <b>{uploadProgress.percent}%</b>
            </div>
            <progress max="100" value={uploadProgress.percent} />
            <small>
              {uploadProgress.phase === "queued"
                ? "Upload complete · Queued for processing"
                : "Uploading securely in resumable chunks"}
            </small>
          </div>
        )}
        <span className="browse-btn">Browse files</span>
      </div>
      <section className="panel documents-panel">
        <div className="panel-heading docs-heading">
          <div>
            <h3>
              All documents <span className="count-badge">{docs.length}</span>
            </h3>
            <p>Your uploaded knowledge sources</p>
          </div>
          <div className="search-box">
            <Search size={16} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search documents…"
            />
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>NAME</th>
                <th>FILE TYPE</th>
                <th>FILE SIZE</th>
                <th>UPLOADED</th>
                <th>STATUS</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((doc) => (
                <DocumentRow
                  key={doc.id}
                  doc={doc}
                  formatSize={formatSize}
                  formatDate={formatDate}
                  deletingId={deletingId}
                  onDelete={handleDelete}
                  onStatusChange={handleStatusChange}
                />
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div className="empty-state">
              <File size={25} />
              <b>No documents found</b>
              <span>Try another search or upload a file.</span>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

// ---------- CHAT - DYNAMIC + STREAMING + HISTORY ----------
function Chat() {
  const [conversations, setConversations] = useState([]);
  const [conversationId, setConversationId] = useState(null);
  const [messages, setMessages] = useState([
    {
      id: "welcome",
      role: "assistant",
      text: "Hi! I am your AI assistant. How can I help you today?",
    },
  ]);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);
  const abortControllerRef = useRef(null);

  const refreshConversations = useCallback(() => {
    chatApi
      .conversations()
      .then((response) => {
        const payload = response.data?.data ?? response.data;
        setConversations(Array.isArray(payload) ? payload : []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshConversations();
    return () => abortControllerRef.current?.abort();
  }, [refreshConversations]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy]);

  async function loadConversation(id) {
    if (busy) return;
    setError("");
    try {
      const response = await chatApi.history(id);
      const payload = response.data?.data ?? response.data;
      const history = Array.isArray(payload.messages) ? payload.messages : [];
      setConversationId(id);
      setMessages(
        history.map((message, index) => ({
          id: message.id ?? `${id}-${index}`,
          role: message.role,
          text: message.content ?? message.text ?? "",
          sources: message.sources ?? [],
        })),
      );
    } catch (loadError) {
      setError(
        loadError.response?.data?.message ||
          "Unable to load this conversation.",
      );
    }
  }

  function newChat() {
    if (busy) abortControllerRef.current?.abort();
    setConversationId(null);
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        role: "assistant",
        text: "New conversation started. How can I help?",
      },
    ]);
    setError("");
    setBusy(false);
  }

  function stopGeneration() {
    abortControllerRef.current?.abort();
  }

  async function send(text = value) {
    const question = text.trim();
    if (!question || busy) return;
    const assistantMessageId = `assistant-${Date.now()}`;
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setMessages((previous) => [
      ...previous,
      { id: `user-${Date.now()}`, role: "user", text: question },
      {
        id: assistantMessageId,
        role: "assistant",
        text: "",
        sources: [],
        streaming: true,
      },
    ]);
    setValue("");
    setError("");
    setBusy(true);
    try {
      await chatApi.sendStream(question, conversationId, {
        signal: controller.signal,
        onToken: (token) => {
          setMessages((previous) =>
            previous.map((message) =>
              message.id === assistantMessageId
                ? { ...message, text: message.text + token }
                : message,
            ),
          );
        },
        onEvent: (event) => {
          if (event.type === "conversation" && event.conversation_id) {
            setConversationId(event.conversation_id);
          }
          if (event.type === "sources" && Array.isArray(event.sources)) {
            setMessages((previous) =>
              previous.map((message) =>
                message.id === assistantMessageId
                  ? { ...message, sources: event.sources }
                  : message,
              ),
            );
          }
          if (event.type === "done") {
            setMessages((previous) =>
              previous.map((message) =>
                message.id === assistantMessageId
                  ? { ...message, streaming: false }
                  : message,
              ),
            );
          }
        },
      });
      setMessages((previous) =>
        previous.map((message) =>
          message.id === assistantMessageId
            ? { ...message, streaming: false }
            : message,
        ),
      );
      refreshConversations();
    } catch (streamError) {
      if (streamError.name !== "AbortError") {
        setError(
          streamError.message || "The AI response could not be completed.",
        );
      }
      setMessages((previous) =>
        previous.map((message) =>
          message.id === assistantMessageId
            ? { ...message, streaming: false }
            : message,
        ),
      );
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setBusy(false);
    }
  }

  return (
    <div className="page-content chat-page">
      <PageHeading
        eyebrow="AI ASSISTANT"
        title="AI Assistant"
        subtitle="Chat with your Laravel AI Agent."
        action={
          <button className="outline-btn" onClick={newChat} disabled={busy}>
            <Plus size={16} /> New chat
          </button>
        }
      />
      {conversations.length > 0 && (
        <div
          style={{
            display: "flex",
            gap: 8,
            flexWrap: "wrap",
            marginBottom: 12,
          }}
        >
          {conversations.slice(0, 5).map((conversation) => (
            <button
              key={conversation.id}
              type="button"
              onClick={() => loadConversation(conversation.id)}
              className="outline-btn"
              disabled={busy}
              style={{ opacity: conversationId === conversation.id ? 1 : 0.7 }}
            >
              {conversation.title || `Chat #${conversation.id}`}
            </button>
          ))}
        </div>
      )}
      <section className="chat-panel panel">
        <div className="chat-top">
          <div className="assistant-avatar">
            <Bot size={19} />
          </div>
          <div>
            <b>AI Assistant</b>
            <small>
              <span /> {busy ? "Generating response…" : "Ready to help"}
            </small>
          </div>
        </div>
        <div
          className="messages"
          aria-live="polite"
          aria-relevant="additions text"
        >
          {messages.map((message) => (
            <div key={message.id} className={`message-row ${message.role}`}>
              <div className={`message-avatar ${message.role}`}>
                {message.role === "assistant" ? (
                  <Sparkles size={15} />
                ) : (
                  <UserRound size={15} />
                )}
              </div>
              <div className="message-body">
                <div className="message-author">
                  {message.role === "assistant" ? "AI Assistant" : "You"}
                </div>
                <div className="message-bubble">
                  {message.text || (message.streaming ? " " : "")}
                  {message.streaming && (
                    <span className="streaming-cursor" aria-label="Generating">
                      ▋
                    </span>
                  )}
                </div>
                {message.sources?.length > 0 && (
                  <div className="message-sources">
                    <b>Sources:</b>{" "}
                    {message.sources.map((source, index) => (
                      <span
                        key={`${source.document_id ?? source.document_name}-${source.chunk_index ?? index}`}
                      >
                        {source.document_name || source}
                        {source.chunk_index !== undefined
                          ? ` (chunk ${Number(source.chunk_index) + 1})`
                          : ""}
                        {index < message.sources.length - 1 ? ", " : ""}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>
        {error && (
          <div className="notice" role="alert">
            {error}
          </div>
        )}
        <form
          className="chat-input"
          onSubmit={(event) => {
            event.preventDefault();
            send();
          }}
        >
          <input
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder="Ask a question about your documents…"
            aria-label="Message"
            disabled={busy}
          />
          {busy ? (
            <button
              type="button"
              onClick={stopGeneration}
              aria-label="Stop generating"
              title="Stop generating"
            >
              <Square size={16} />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!value.trim()}
              aria-label="Send message"
            >
              <Send size={17} />
            </button>
          )}
        </form>
        <div className="chat-disclaimer">
          AI can make mistakes. Verify important information.
        </div>
      </section>
    </div>
  );
}

// ---------- SETTINGS - DYNAMIC ----------
function SettingsPage({ profile }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [citations, setCitations] = useState(true);
  const [history, setHistory] = useState(true);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    settingsApi
      .get()
      .then((res) => {
        const d = res.data.data || res.data;
        setName(d.name || profile?.name || "");
        setEmail(d.email || profile?.email || "");
        setCitations(d.show_citations ?? true);
        setHistory(d.keep_history ?? true);
      })
      .catch(() => {
        setName(profile?.name || "");
        setEmail(profile?.email || "");
      })
      .finally(() => setLoading(false));
  }, [profile]);

  async function save() {
    setSaving(true);
    setSaved(false);
    try {
      await settingsApi.update({
        name,
        email,
        show_citations: citations,
        keep_history: history,
      });
      setSaved(true);
    } catch {
      alert("Save failed - Laravel /settings API check karo");
    } finally {
      setSaving(false);
    }
  }

  if (loading)
    return (
      <div className="page-content">
        <p>Loading settings...</p>
      </div>
    );

  return (
    <div className="page-content">
      <PageHeading
        eyebrow="PREFERENCES"
        title="Settings"
        subtitle="Manage your profile and workspace preferences."
      />
      <section className="panel settings-panel">
        <div className="settings-section">
          <h3>Profile information</h3>
          <p>Update the personal details associated with your account.</p>
          <label>
            Full name
            <input value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label>
            Email address
            <input value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <button className="primary-btn" onClick={save} disabled={saving}>
            <Check size={16} /> {saving ? "Saving..." : "Save changes"}
          </button>
          {saved && (
            <span className="saved-note">Settings saved to Laravel.</span>
          )}
        </div>
        <div className="settings-section">
          <h3>AI preferences</h3>
          <p>These controls are connected to your Laravel AI configuration.</p>
          <div className="setting-row">
            <div>
              <b>Answer with source citations</b>
              <small>Show which documents support each answer.</small>
            </div>
            <span
              className={`toggle ${citations ? "on" : ""}`}
              onClick={() => setCitations(!citations)}
            >
              <i />
            </span>
          </div>
          <div className="setting-row">
            <div>
              <b>Conversation history</b>
              <small>Keep previous AI conversations in your workspace.</small>
            </div>
            <span
              className={`toggle ${history ? "on" : ""}`}
              onClick={() => setHistory(!history)}
            >
              <i />
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}

// ---------- AUTHENTICATED WORKSPACE ----------
function WorkspaceApp() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout } = useAuth();
  const { docs, setDocs, profile, refreshDocs } = useWorkspace(user);
  const [loggingOut, setLoggingOut] = useState(false);
  const location = useLocation();
  const title = useMemo(
    () => titleMap[location.pathname] || "Workspace",
    [location.pathname],
  );

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
      toast.success("Logged out successfully.");
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Logout failed. Please try again.",
      );
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="app-shell">
      <Sidebar
        mobileOpen={mobileOpen}
        close={() => setMobileOpen(false)}
        docsCount={docs.length}
        profile={profile}
        onLogout={handleLogout}
        loggingOut={loggingOut}
      />
      <main className="main-area">
        <Header
          title={title}
          onMenu={() => setMobileOpen(true)}
          profile={profile}
        />
        <Routes>
          <Route
            path="/"
            element={<Dashboard docs={docs} profile={profile} />}
          />
          <Route path="/chat" element={<Chat />} />
          <Route
            path="/documents"
            element={
              <Documents
                docs={docs}
                setDocs={setDocs}
                refreshDocs={refreshDocs}
              />
            }
          />
          <Route
            path="/settings"
            element={<SettingsPage profile={profile} />}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <footer className="app-footer">
          <span>© 2026 DocuMind</span>
          <span>
            Built for smarter knowledge work <Sparkles size={12} />
          </span>
        </footer>
      </main>
    </div>
  );
}

function GuestRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="auth-loading">
        <span className="auth-spinner" />
        Checking your session...
      </div>
    );
  }

  if (user) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <GuestRoute>
            <Login />
          </GuestRoute>
        }
      />
      <Route
        path="/register"
        element={
          <GuestRoute>
            <Register />
          </GuestRoute>
        }
      />
      <Route element={<ProtectedRoute />}>
        <Route path="/*" element={<WorkspaceApp />} />
      </Route>
    </Routes>
  );
}
