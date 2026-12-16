import { useEffect, useState, type FormEvent, type ChangeEvent } from "react";
import {
  categories,
  categoryLabels,
  daysUntil,
  isReminder,
  load,
  save,
  shareFile,
  toICS,
  type Reminder,
} from "./events";

const blank = (): Reminder => ({
  id: "",
  title: "",
  date: "",
  time: "",
  category: "Evento",
  note: "",
});
const countdown = (n: number) =>
  n === 0
    ? "today"
    : n === 1
      ? "tomorrow"
      : n > 0
        ? `${n} days left`
        : `${-n} days ago`;

function Cut({ text }: { text: string }) {
  return (
    <span className="cut" role="img" aria-label={text}>
      {[...text].map((c, i) =>
        c === " " ? (
          <i key={i} className="gap" />
        ) : (
          <b key={i} aria-hidden="true">
            {c}
          </b>
        ),
      )}
    </span>
  );
}

function Header() {
  const now = new Date();
  const days = [-2, -1, 0, 1, 2].map(
    (n) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + n),
  );
  const night = now.getHours() < 6 || now.getHours() >= 18;

  return (
    <header className={night ? "night" : "day"}>
      <img
        className="scene"
        src={night ? "./fundo-noite.svg" : "./fundo-dia.svg"}
        alt=""
      />
      <h1>
        <Cut text={now.toLocaleDateString("en-US", { month: "long" })} />
      </h1>
      <ol>
        {days.map((d, i) => (
          <li
            key={i}
            className={[
              i === 2 ? "now" : "",
              d.getDay() % 6 === 0 ? "weekend" : "",
            ].join(" ")}
          >
            {i === 2 && <img className="marker" src="./marcador.svg" alt="" />}
            <strong>{d.getDate()}</strong>
            <span>{d.toLocaleDateString("en-US", { weekday: "long" })}</span>
          </li>
        ))}
      </ol>
    </header>
  );
}

const shortTime = (t: string) =>
  t
    ? new Date(`2000-01-01T${t}`).toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
      })
    : "All day";
const shortDate = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;

export default function App() {
  const [list, setList] = useState<Reminder[] | null>(null);
  const [draft, setDraft] = useState<Reminder | null>(null);
  const [showPast, setShowPast] = useState(false);
  const [message, setMessage] = useState("");
  const [, setTick] = useState(0);

  useEffect(() => {
    load()
      .then(setList)
      .catch(() =>
        setMessage(
          "Couldn't load your events. Close the app and open it again.",
        ),
      );
    navigator.storage?.persist?.();
    const refresh = () => setTick((t) => t + 1);
    document.addEventListener("visibilitychange", refresh);
    const timer = setInterval(refresh, 60000);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  async function commit(next: Reminder[]) {
    try {
      await save(next);
      setList(next);
      setMessage("");
      return true;
    } catch {
      setMessage(
        "Couldn't save. Check the free space on your iPhone.",
      );
      return false;
    }
  }

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    if (!list || !draft || !draft.title.trim()) return;
    const item = { ...draft, id: draft.id || Date.now().toString(36) };
    if (await commit([...list.filter((e) => e.id !== item.id), item]))
      setDraft(null);
  }

  async function remove() {
    if (list && draft && (await commit(list.filter((e) => e.id !== draft.id))))
      setDraft(null);
  }

  async function restore(ev: ChangeEvent<HTMLInputElement>) {
    const input = ev.target;
    const file = input.files?.[0];
    if (!file || !list) return;
    try {
      const data: unknown = JSON.parse(await file.text());
      if (!Array.isArray(data) || !data.every(isReminder)) throw new Error();
      const merged = new Map([...list, ...data].map((e) => [e.id, e]));
      await commit([...merged.values()]);
    } catch {
      setMessage("That file isn't a valid backup from this app.");
    }
    input.value = "";
  }

  const sorted = [...(list ?? [])].sort((a, b) =>
    (a.date + a.time).localeCompare(b.date + b.time),
  );
  const upcoming = sorted.filter((e) => daysUntil(e.date) >= 0);
  const past = sorted.filter((e) => daysUntil(e.date) < 0).reverse();
  const today = upcoming.filter((e) => daysUntil(e.date) === 0);
  const coming = upcoming.filter((e) => daysUntil(e.date) > 0);

  if (draft) {
    const set =
      (field: keyof Reminder) =>
      (
        ev: ChangeEvent<
          HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
        >,
      ) =>
        setDraft({ ...draft, [field]: ev.target.value });
    return (
      <main className="menu">
        <h1>
          <Cut key={draft.id} text={draft.id ? "edit" : "new"} />
        </h1>
        {message && <p role="alert">{message}</p>}
        <form onSubmit={submit}>
          <label>
            Title
            <input required value={draft.title} onChange={set("title")} />
          </label>
          <label>
            Date
            <input
              required
              type="date"
              value={draft.date}
              onChange={set("date")}
            />
          </label>
          <label>
            Time (optional)
            <input type="time" value={draft.time} onChange={set("time")} />
          </label>
          <label>
            Category
            <select value={draft.category} onChange={set("category")}>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {categoryLabels[c]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Note
            <textarea rows={3} value={draft.note} onChange={set("note")} />
          </label>
          <button className="primary">Save event</button>
          {draft.id && (
            <>
              <button
                type="button"
                onClick={() =>
                  shareFile("event.ics", toICS(draft), "text/calendar")
                }
              >
                Add to Calendar
              </button>
              <button type="button" className="danger" onClick={remove}>
                Delete event
              </button>
            </>
          )}
          <button type="button" onClick={() => setDraft(null)}>
            Back
          </button>
        </form>
      </main>
    );
  }

  const row = (e: Reminder) => {
    const n = daysUntil(e.date);
    return (
      <button key={e.id} className="row" onClick={() => setDraft(e)}>
        <strong>{n === 0 ? shortTime(e.time) : shortDate(e.date)}</strong>
        <span>{e.title}</span>
        {n !== 0 && <small>{countdown(n)}</small>}
      </button>
    );
  };

  return (
    <main>
      <Header />
      {message && <p role="alert">{message}</p>}
      <h2>
        <Cut text="TODAY" />
      </h2>
      {list && !today.length && <p>Nothing for today.</p>}
      {today.map(row)}
      <h2>
        <Cut text="coming up" />
      </h2>
      {list && !coming.length && (
        <p>Nothing scheduled. Tap “New event” to add one.</p>
      )}
      {coming.map(row)}
      {past.length > 0 && (
        <button onClick={() => setShowPast(!showPast)}>
          {showPast ? "Hide" : "Show"} past events
        </button>
      )}
      {showPast && past.map(row)}
      {list && (
        <footer>
          <button
            onClick={() =>
              shareFile(
                "reminders-backup.json",
                JSON.stringify(list),
                "application/json",
              )
            }
          >
            Export backup
          </button>
          <label className="file">
            Import backup
            <input
              type="file"
              accept=".json,application/json"
              onChange={restore}
            />
          </label>
        </footer>
      )}
      {list && (
        <button className="primary add" onClick={() => setDraft(blank())}>
          New event
        </button>
      )}
    </main>
  );
}
