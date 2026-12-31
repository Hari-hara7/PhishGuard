"use client";
import { useState, useEffect } from "react";
import { ArrowRight, ArrowLeft, CheckCircle2, ChevronRight, BookOpen } from "lucide-react";
import { toast } from "sonner";
import { lessons, type Lesson, type UserProgress } from "@/lib/lessons";
import { Page, Panel } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import {
  SearchField,
  Select,
  Badge,
  Modal,
  Empty,
  Confirm,
  Notice,
} from "@/components/ui/controls";
const empty: UserProgress = { points: 0, level: 1, completedLessons: [], badges: [], streak: 0 };
const key = "phishguard-progress";
const topics = {
  phishing: "Phishing",
  mobile: "Mobile security",
  social: "Social engineering",
  general: "General security",
  malware: "Malware",
};
function Reader({ lesson, finish }: { lesson: Lesson; finish: () => void }) {
  const [second, next] = useState(false),
    [answer, choose] = useState<number>();
  const { title, content, keyPoints } = second ? lesson.content.page2 : lesson.content.page1;
  const quiz = second && lesson.content.page2.quiz;
  const wrong = quiz && answer !== undefined && answer !== quiz.correct;
  return (
    <div className="stack">
      <small>
        Part {second ? 2 : 1} of 2 · {lesson.points} points
      </small>
      <h3 aria-live="polite">{title}</h3>
      <p>{content}</p>
      <ul className="lesson-points">
        {keyPoints.map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
      {quiz && (
        <fieldset>
          <legend className="font-medium mb-3">{quiz.question}</legend>
          {quiz.options.map((text, i) => (
            <label key={text} className="check py-2">
              <input type="radio" name="answer" checked={answer === i} onChange={() => choose(i)} />
              {text}
            </label>
          ))}
        </fieldset>
      )}
      {wrong && <Notice tone="warning">Review the key points and try another answer.</Notice>}
      {quiz && answer === quiz.correct && (
        <Notice tone="success">Correct. Finish the lesson to save your progress.</Notice>
      )}
      <div className="between">
        {second && (
          <Button onClick={() => next(false)}>
            <ArrowLeft size={16} />
            Back
          </Button>
        )}
        <Button
          variant="primary"
          disabled={!!quiz && answer !== quiz.correct}
          onClick={() => {
            if (second) finish();
            else {
              next(true);
              document.querySelector("[role=dialog]")?.scrollTo(0, 0);
            }
          }}
        >
          {second ? "Finish lesson" : "Continue"}
          <ArrowRight size={16} />
        </Button>
      </div>
    </div>
  );
}
export default function Awareness() {
  const [progress, setProgress] = useState(empty),
    [lesson, view] = useState<Lesson>();
  const [term, search] = useState(""),
    [topic, filter] = useState(""),
    [difficulty, setLevel] = useState("");
  useEffect(() => {
    try {
      const data = JSON.parse(localStorage.getItem(key) || "null");
      if (
        Array.isArray(data?.completedLessons) &&
        Array.isArray(data.badges) &&
        Number.isFinite(data.points)
      )
        setProgress({ ...empty, ...data });
    } catch {
      toast.error("Couldn’t load saved lesson progress.");
    }
  }, []);
  function save(next: UserProgress) {
    setProgress(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      toast.error("Progress is only available in this tab.");
    }
  }
  function finish(l: Lesson) {
    view(undefined);
    if (progress.completedLessons.includes(l.id)) return;
    const points = progress.points + l.points;
    const completedLessons = [...progress.completedLessons, l.id];
    const badges = new Set(progress.badges);
    badges.add("First Steps");
    if (completedLessons.length >= 3) badges.add("Quick Learner");
    if (points >= 500) badges.add("Security Expert");
    if (l.category === "phishing") badges.add("Phishing Hunter");
    save({
      points,
      completedLessons,
      level: Math.floor(points / 500) + 1,
      badges: [...badges],
      streak: progress.streak + 1,
    });
    toast.success("Lesson completed · " + l.points + " points earned");
  }
  const filtered = lessons.filter(
    (l) =>
      (!topic || topic === l.category) &&
      (!difficulty || l.difficulty === difficulty) &&
      [l.title, l.description, topics[l.category]]
        .join(" ")
        .toLowerCase()
        .includes(term.toLowerCase().trim()),
  );
  return (
    <Page
      narrow
      title="Security awareness"
      subtitle="Practice spotting suspicious messages, links and requests."
    >
      <Panel className="pad stack">
        <div className="between">
          <h2>
            {progress.completedLessons.length} of {lessons.length} lessons complete
          </h2>
          <small>
            Level {progress.level} · {progress.points} points
          </small>
        </div>
        <progress
          aria-label="Lesson progress"
          max={lessons.length}
          value={progress.completedLessons.length}
        />
        {!!progress.badges.length && (
          <div className="actions">
            {progress.badges.map((b) => (
              <Badge tone="success" key={b}>
                {b}
              </Badge>
            ))}
          </div>
        )}
      </Panel>
      <div className="filters">
        <SearchField label="Search lessons" value={term} onChange={search} />
        <Select label="Topic" value={topic} onChange={(e) => filter(e.target.value)}>
          <option value="">All topics</option>
          {Object.entries(topics).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
        <Select label="Level" value={difficulty} onChange={(e) => setLevel(e.target.value)}>
          <option value="">All levels</option>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </Select>
      </div>
      <Panel className="divided">
        {filtered.length ? (
          filtered.map((l) => {
            const completed = progress.completedLessons.includes(l.id);
            return (
              <button className="lesson list-link row pad" key={l.id} onClick={() => view(l)}>
                <l.icon size={20} />
                <span className="grow">
                  <strong>{l.title}</strong>
                  <span className="block small my-1">{l.description}</span>
                  <small className="capitalize">
                    {l.difficulty} · {l.duration} · {l.points} points
                  </small>
                </span>
                {completed ? (
                  <CheckCircle2 aria-label="Completed" size={20} data-tone="success" />
                ) : (
                  <ChevronRight size={18} />
                )}
              </button>
            );
          })
        ) : (
          <Empty
            icon={BookOpen}
            title="No lessons match"
            description="Try a broader search or another level."
          />
        )}
      </Panel>
      <div className="between">
        <small>Progress is saved on this device.</small>
        <Confirm
          title="Reset progress?"
          description="Remove completed lessons, points and badges from this device."
          action="Reset progress"
          onConfirm={() => save(empty)}
        >
          <Button size="sm" disabled={!progress.completedLessons.length}>
            Reset progress
          </Button>
        </Confirm>
      </div>
      <Modal
        open={!!lesson}
        onOpenChange={(v) => {
          if (!v) view(undefined);
        }}
        title={lesson?.title || "Lesson"}
        kind="wide"
      >
        {lesson && <Reader lesson={lesson} finish={() => finish(lesson)} />}
      </Modal>
    </Page>
  );
}
