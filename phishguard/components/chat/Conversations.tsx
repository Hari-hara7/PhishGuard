"use client";
import { useEffect, useState, useRef } from "react";
import { ArrowLeft, MessagesSquare, Plus, Send, ThumbsUp, Trash2 } from "lucide-react";
import {
  collection,
  doc,
  deleteDoc,
  updateDoc,
  addDoc,
  arrayUnion,
  arrayRemove,
} from "firebase/firestore";
import { toast } from "sonner";
import { useCollection } from "@/lib/collections";
import { millis } from "@/lib/history";
import { db } from "@/lib/firebase";
import { useAccount } from "@/components/layout/Account";
import { ConfirmedDate } from "@/components/ui/date";
import { Panel } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import {
  SearchField,
  Loading,
  Empty,
  Select,
  Badge,
  Confirm,
  Notice,
  TextArea,
  usePages,
} from "@/components/ui/controls";
type Author = { id: string; name: string; email: string; avatar: string };
interface Message {
  content: string;
  timestamp: unknown;
}
interface Question extends Message {
  id: string;
  student: Author;
  category: string;
  status: string;
  likes?: number;
  priority?: string;
  likedBy?: string[];
  tags?: string[];
  answer?: Message & { answeredBy: Author };
  replies?: Array<Message & { sender: Author }>;
}
const categories: Record<string, string> = {
  general: "General",
  phishing: "Phishing",
  scams: "Scam awareness",
  security: "Security",
  technical: "Technical help",
};
function Thread({ q, admin, close }: { q: Question; admin: boolean; close: () => void }) {
  const { user } = useAccount();
  const [busy, setBusy] = useState(false);
  const log = useRef<HTMLDivElement>(null),
    pinned = useRef(true);
  const posts = [
    { ...q, author: q.student, staff: false },
    ...(q.replies || []).map((m) => ({ ...m, author: m.sender, staff: false })),
    ...(q.answer ? [{ ...q.answer, author: q.answer.answeredBy, staff: true }] : []),
  ].sort((a, b) => millis(a.timestamp) - millis(b.timestamp));
  useEffect(() => {
    if (log.current && pinned.current) log.current.scrollTop = log.current.scrollHeight;
  }, [posts.length]);
  const liked = !!user && q.likedBy?.includes(user.uid);
  const ref = doc(db, "questions", q.id);
  async function update(changes: { likedBy: ReturnType<typeof arrayUnion> } | { status: string }) {
    if (busy) return;
    setBusy(true);
    try {
      await updateDoc(ref, changes);
    } catch {
      toast.error("Could not update this conversation. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="between">
        <Badge tone={q.status === "unanswered" ? "warning" : "success"}>{q.status}</Badge>
        <div className="actions">
          {admin ? (
            <>
              <Button
                size="sm"
                disabled={busy}
                onClick={() =>
                  update({
                    status:
                      q.status === "resolved" ? (q.answer ? "answered" : "unanswered") : "resolved",
                  })
                }
              >
                {q.status === "resolved" ? "Reopen" : "Resolve"}
              </Button>
              <Confirm
                title="Delete conversation?"
                description="This permanently removes the question and all replies."
                action="Delete"
                onConfirm={async () => {
                  await deleteDoc(ref);
                  close();
                }}
              >
                <Button size="icon" variant="ghost" aria-label="Delete conversation">
                  <Trash2 size={16} />
                </Button>
              </Confirm>
            </>
          ) : (
            <Button
              size="sm"
              disabled={busy}
              aria-pressed={!!liked}
              onClick={() =>
                user && update({ likedBy: liked ? arrayRemove(user.uid) : arrayUnion(user.uid) })
              }
            >
              <ThumbsUp size={15} />
              {liked ? "Liked" : "Like"} · {(q.likes || 0) + (q.likedBy?.length || 0)}
            </Button>
          )}
        </div>
      </div>
      <div
        role="log"
        aria-label="Conversation messages"
        className="posts divided"
        ref={log}
        tabIndex={0}
        onScroll={(e) => {
          const el = e.currentTarget;
          pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 64;
        }}
      >
        {posts.map((m, i) => (
          <article key={i} className="post">
            <div className="between">
              <strong>
                {m.author?.name || "Member"} {m.staff && <Badge>Team</Badge>}
              </strong>
              <small>
                <ConfirmedDate value={millis(m.timestamp)} />
              </small>
            </div>
            <div className="prose mt-2">{m.content}</div>
          </article>
        ))}
      </div>
    </>
  );
}
export default function Conversations({ admin = false }: { admin?: boolean }) {
  const { user } = useAccount();
  const { data, loading, failed, retry } = useCollection<Question>("questions", "timestamp");
  const [term, search] = useState(""),
    [category, filter] = useState(""),
    [status, select] = useState(""),
    [order, sort] = useState("Newest");
  const [topic, setTopic] = useState("general"),
    [id, view] = useState(""),
    [drafts, save] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false),
    [failure, setFailure] = useState("");
  const current = data.find((q) => q.id === id);
  const draft = drafts[id] || "";
  const filtered = data.filter(
    (q) =>
      (!category || category === q.category) &&
      (!status || q.status === status) &&
      [q.content, q.student?.name, q.answer?.content, ...(q.tags || [])]
        .join(" ")
        .toLowerCase()
        .includes(term.trim().toLowerCase()),
  );
  if (order === "Oldest") filtered.reverse();
  if (order === "Most liked")
    filtered.sort(
      (a, b) =>
        (b.likes || 0) + (b.likedBy?.length || 0) - (a.likes || 0) - (a.likedBy?.length || 0),
    );
  const { rows, pagination, reset } = usePages(filtered, 6);
  if (loading) return <Loading />;
  if (failed)
    return (
      <Empty title="Couldn’t load conversations" description="Check your connection and sign-in.">
        <Button onClick={retry}>Retry</Button>
      </Empty>
    );
  function open(next: string) {
    if (!busy) {
      view(next);
      setFailure("");
    }
  }
  async function send() {
    if (!draft.trim() || !user || busy || (!current && (admin || id !== "new"))) return;
    setBusy(true);
    setFailure("");
    const author = {
      id: user.uid,
      name: user.displayName || "Member",
      email: user.email || "",
      avatar: user.photoURL || "",
    };
    const message = { content: draft.trim(), timestamp: new Date() };
    try {
      if (!current) {
        const created = await addDoc(collection(db, "questions"), {
          ...message,
          student: author,
          category: topic,
          priority: "medium",
          status: "unanswered",
          likes: 0,
          views: 0,
          tags: [topic],
          replies: [],
        });
        view(created.id);
        filter("");
        select("");
        search("");
        reset();
      } else {
        const ref = doc(db, "questions", current.id);
        if (admin)
          await updateDoc(ref, { answer: { ...message, answeredBy: author }, status: "answered" });
        else await updateDoc(ref, { replies: arrayUnion({ ...message, sender: author }) });
      }
      save((prev) => ({ ...prev, [id]: "" }));
    } catch {
      setFailure("Message not sent. Your text is still here.");
    } finally {
      setBusy(false);
    }
  }
  const options = Object.entries(categories).map(([key, value]) => (
    <option key={key} value={key}>
      {value}
    </option>
  ));
  const canSend = current
    ? current.status !== "resolved" && (!admin || !current.answer)
    : id === "new" && !admin;
  return (
    <div className="stack">
      <div className="between">
        <small>
          {data.length} conversations · {data.filter((q) => q.status === "unanswered").length}{" "}
          unanswered
        </small>
        {!admin && (
          <Button
            variant="primary"
            disabled={busy}
            onClick={() => {
              open("new");
              setTopic(category || "general");
            }}
          >
            <Plus size={16} />
            Ask a question
          </Button>
        )}
      </div>
      <div className="filters" onChange={reset}>
        <SearchField value={term} label="Search conversations" onChange={search} />
        <Select label="Topic filter" value={category} onChange={(e) => filter(e.target.value)}>
          <option value="">All topics</option>
          {options}
        </Select>
        <Select label="Status" value={status} onChange={(e) => select(e.target.value)}>
          <option value="">All statuses</option>
          <option value="unanswered">Unanswered</option>
          <option value="answered">Answered</option>
          <option value="resolved">Resolved</option>
        </Select>
        <Select label="Order" value={order} onChange={(e) => sort(e.target.value)}>
          <option>Newest</option>
          <option>Oldest</option>
          <option>Most liked</option>
        </Select>
      </div>
      <Panel className="chat" data-open={!!id}>
        <div className="threads divided">
          {rows.map((q) => (
            <button
              className="list-link thread"
              key={q.id}
              aria-pressed={q.id === id}
              onClick={() => open(q.id)}
            >
              <span className="between">
                <strong>{q.student?.name || "Member"}</strong>
                <Badge>{q.status}</Badge>
              </span>
              <span className="line-clamp-2">{q.content}</span>
              <small>
                {categories[q.category] || "General"} ·{" "}
                {admin && q.priority ? q.priority + " priority · " : ""}
                <ConfirmedDate value={millis(q.timestamp)} />
              </small>
            </button>
          ))}
          {!rows.length && <Empty title={data.length ? "No matches" : "No conversations yet"} />}
          {pagination}
        </div>
        <div className="conversation stack pad">
          {id && (
            <Button className="back" size="sm" onClick={() => open("")}>
              <ArrowLeft size={16} />
              Conversation list
            </Button>
          )}
          {current ? (
            <Thread key={current.id} q={current} admin={admin} close={() => open("")} />
          ) : id === "new" ? (
            <>
              <h2>Ask the community</h2>
              <Select
                label="Question topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
              >
                {options}
              </Select>
            </>
          ) : (
            <Empty
              icon={MessagesSquare}
              title="Select a conversation"
              description={
                admin
                  ? "Choose a question to review or answer."
                  : "Open a topic or start a new question."
              }
            />
          )}
          {canSend && (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
            >
              <label className="field">
                {current ? (admin ? "Official answer" : "Reply") : "Question"}
                <TextArea
                  key={id}
                  disabled={busy}
                  required
                  maxLength={4000}
                  value={draft}
                  onChange={(e) => save({ ...drafts, [id]: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.metaKey || e.ctrlKey))
                      e.currentTarget.form?.requestSubmit();
                  }}
                  placeholder="Write a message…"
                />
              </label>
              <small>Visible to signed-in members. Leave out private information.</small>
              {failure && <Notice>{failure}</Notice>}
              <Button
                type="submit"
                disabled={!draft.trim()}
                busy={busy}
                className="self-end"
                variant="primary"
              >
                <Send size={16} />
                {busy ? "Sending…" : failure ? "Retry" : "Send"}
              </Button>
            </form>
          )}
        </div>
      </Panel>
    </div>
  );
}
