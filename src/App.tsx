import { useEffect, useState } from "react";
import { Search, Plus, MessageCircle, Phone, Users, Settings, LockKeyhole, Send, Paperclip, MoreHorizontal, ShieldCheck, LogOut, UserRound } from "lucide-react";
import { isSupabaseConfigured, supabase } from "./lib/supabase";

type Profile = { id: string; username: string; display_name: string | null; avatar_url: string | null };
type ChatMessage = { id: string; content: string; sender_id: string; created_at: string };
type Conversation = { id: string; title: string; username: string; lastMessage: string; time: string; unread: number; avatar: string; online?: boolean };

const demoChats: Conversation[] = [
  { id: "sample-1", title: "NEXA Community", username: "@nexa", lastMessage: "Welcome to a more private way to connect.", time: "Now", unread: 2, avatar: "N", online: true },
  { id: "sample-2", title: "Amara", username: "@amara", lastMessage: "Voice note • 0:18", time: "9:41", unread: 0, avatar: "A", online: true },
  { id: "sample-3", title: "Tobi", username: "@tobi", lastMessage: "That works for me 🙌", time: "Yesterday", unread: 0, avatar: "T" },
  { id: "sample-4", title: "Design Circle", username: "@designcircle", lastMessage: "You: Sent the new concept", time: "Tue", unread: 0, avatar: "D" },
];

export default function App() {
  const [session, setSession] = useState<any>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [authError, setAuthError] = useState("");
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Conversation>(demoChats[0]);
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [tab, setTab] = useState("Chats");

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!supabase || !session?.user) return;
    supabase.from("profiles").select("id,username,display_name,avatar_url").eq("id", session.user.id).maybeSingle()
      .then(({ data }) => setProfile(data as Profile | null));
  }, [session]);

  useEffect(() => {
    if (!supabase || selected.id.startsWith("sample-") || !session?.user) { setMessages([]); return; }
    let active = true;
    const load = async () => {
      const { data } = await supabase!.from("messages").select("id,content,sender_id,created_at").eq("conversation_id", selected.id).order("created_at", { ascending: true }).limit(100);
      if (active) setMessages((data ?? []) as ChatMessage[]);
    };
    void load();
    const channel = supabase.channel("messages:" + selected.id).on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: "conversation_id=eq." + selected.id }, payload => {
      if (active) setMessages(prev => [...prev, payload.new as ChatMessage]);
    }).subscribe();
    return () => { active = false; void supabase!.removeChannel(channel); };
  }, [selected.id, session]);

  const submitAuth = async (event: React.FormEvent) => {
    event.preventDefault(); setAuthError(""); setBusy(true);
    if (!supabase) { setAuthError("Connect Supabase first using the environment variables."); setBusy(false); return; }
    const result = authMode === "signup"
      ? await supabase.auth.signUp({ email, password, options: { data: { username: username.trim().toLowerCase(), display_name: displayName.trim() } } })
      : await supabase.auth.signInWithPassword({ email, password });
    if (result.error) setAuthError(result.error.message);
    else if (authMode === "signup" && !result.data.session) setAuthError("Check your email to confirm your account.");
    setBusy(false);
  };

  const sendMessage = async (event: React.FormEvent) => {
    event.preventDefault();
    const body = message.trim();
    if (!body || !supabase || !session?.user || selected.id.startsWith("sample-")) return;
    const { error } = await supabase.from("messages").insert({ conversation_id: selected.id, sender_id: session.user.id, content: body, message_type: "text" });
    if (error) setAuthError(error.message); else setMessage("");
  };

  if (!session) return <div className="auth-page"><div className="auth-card"><div className="brand"><div className="brand-mark">N</div><span>NEXA</span></div><div className="eyebrow"><LockKeyhole size={14}/> PRIVATE BY DESIGN</div><h1>{authMode === "login" ? "Welcome back." : "Create your space."}</h1><p className="muted">Meaningful conversations, with privacy at the center.</p><form onSubmit={submitAuth} className="auth-form">{authMode === "signup" && <><label>Display name<input value={displayName} onChange={e=>setDisplayName(e.target.value)} placeholder="Your name" required /></label><label>Username<input value={username} onChange={e=>setUsername(e.target.value)} placeholder="unique_username" minLength={3} required /></label></>}<label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" required /></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" minLength={8} required /></label>{authError && <div className="error">{authError}</div>}<button className="primary" disabled={busy}>{busy ? "Please wait…" : authMode === "login" ? "Sign in" : "Create account"}</button></form><button className="switch" onClick={()=>{setAuthMode(authMode === "login" ? "signup" : "login");setAuthError("");}}>{authMode === "login" ? "New to NEXA? Create an account" : "Already have an account? Sign in"}</button><div className="auth-foot"><ShieldCheck size={15}/> Your conversations deserve privacy.</div>{!isSupabaseConfigured && <div className="config-note">Setup needed: configure Supabase in your environment.</div>}</div></div>;

  return <div className="app-shell"><aside className="rail"><div className="brand-mark">N</div><button className={tab==="Chats"?"rail-btn active":"rail-btn"} onClick={()=>setTab("Chats")} title="Chats"><MessageCircle/></button><button className={tab==="Calls"?"rail-btn active":"rail-btn"} onClick={()=>setTab("Calls")} title="Calls"><Phone/></button><button className={tab==="Contacts"?"rail-btn active":"rail-btn"} onClick={()=>setTab("Contacts")} title="Contacts"><Users/></button><div className="rail-bottom"><button className="rail-btn" onClick={()=>setTab("Settings")} title="Settings"><Settings/></button><button className="rail-btn" onClick={()=>void supabase?.auth.signOut()} title="Sign out"><LogOut/></button></div></aside>
    <section className="chat-list"><header className="list-header"><div><div className="brand-word">NEXA <span className="online-dot"/></div><p className="muted small">{profile?.display_name || session.user.email || "Your private space"}</p></div><button className="icon-btn" title="New chat"><Plus/></button></header><div className="searchbox"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search conversations"/></div><div className="list-title">{tab.toUpperCase()} <span>{demoChats.length}</span></div>{demoChats.filter(c=>(c.title+" "+c.username).toLowerCase().includes(search.toLowerCase())).map(chat=><button className={"conversation "+(selected.id===chat.id?"selected":"")} key={chat.id} onClick={()=>setSelected(chat)}><div className="avatar">{chat.avatar}{chat.online&&<i/>}</div><div className="conv-copy"><div className="conv-top"><strong>{chat.title}</strong><time>{chat.time}</time></div><div className="conv-bottom"><span>{chat.lastMessage}</span>{chat.unread>0&&<b>{chat.unread}</b>}</div></div></button>)}<div className="list-footer"><LockKeyhole size={13}/> Messages are yours. Always.</div></section>
    <main className="conversation-pane"><header className="conversation-header"><div className="avatar">{selected.avatar}</div><div className="header-copy"><strong>{selected.title}</strong><span>{selected.online?"Active now":selected.username}</span></div><div className="header-actions"><button className="icon-btn" title="Voice call"><Phone/></button><button className="icon-btn" title="More"><MoreHorizontal/></button></div></header><div className="message-area">{selected.id.startsWith("sample-") ? <div className="welcome-thread"><div className="hero-lock"><LockKeyhole size={28}/></div><h2>Your space. Your people.</h2><p>Start conversations that matter. NEXA is being built with privacy at its core.</p><div className="sample-bubble">Welcome to NEXA. This sample thread is just a preview — messages become live when your backend is connected.</div></div> : messages.map(m=><div className={"bubble "+(m.sender_id===session.user.id?"mine":"")} key={m.id}><p>{m.content}</p><time>{new Date(m.created_at).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</time></div>)}</div><form className="composer" onSubmit={sendMessage}><button type="button" className="icon-btn" title="Attach file"><Paperclip/></button><input value={message} onChange={e=>setMessage(e.target.value)} placeholder="Write a message…" disabled={selected.id.startsWith("sample-")}/><button className="send-btn" disabled={!message.trim()||selected.id.startsWith("sample-")} title="Send"><Send size={17}/></button></form></main></div>;
}