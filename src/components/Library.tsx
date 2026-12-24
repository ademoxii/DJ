import { useEffect, useState, useRef } from "react";
import {
  ListMusic,
  Music2,
  Search,
  ExternalLink,
  Plus,
  GripVertical,
  X,
  Save,
  Trash2,
  Download,
  Upload,
  Pencil,
  ArrowUp,
  Play,
  Folder,
} from "lucide-react";
import { useLibrary, save, Track, Side, time, linkId, tracks } from "../model";
import { Art } from "./Deck";
type Props = {
  load: (s: Side, t: Track) => void;
  configured: boolean;
  sessionKey: string;
  settings: () => void;
  playing: Track[];
  next: () => void;
};
function decode(s: string) {
  const doc = new DOMParser().parseFromString(
    "<textarea>" + s.replaceAll("<", "&lt;") + "</textarea>",
    "text/html",
  );
  return doc.body.textContent || s;
}
export function Library({
  load,
  configured,
  sessionKey,
  settings,
  playing,
  next,
}: Props) {
  const { queue, lists, auto } = useLibrary();
  const [tab, choose] = useState(false),
    [query, set] = useState(""),
    [results, show] = useState<Track[]>(tracks),
    [msg, message] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const q = query.trim();
  const external =
    "https://www.youtube.com/results?search_query=" + encodeURIComponent(q);
  useEffect(() => {
    message("");
    if (!q) {
      show(tracks);
      return;
    }
    const id = linkId(q);
    if (id) {
      show([
        tracks.find((t) => t.id === id) || {
          id,
          title: "YouTube • " + id,
          artist: "Direct link",
          duration: 0,
        },
      ]);
      return;
    }
    if (!configured) {
      show(
        tracks.filter((t) =>
          (t.artist + " " + t.title).toLowerCase().includes(q.toLowerCase()),
        ),
      );
      return;
    }
    const controller = new AbortController();
    message("Searching YouTube…");
    const timer = setTimeout(async () => {
      try {
        const r = await fetch("/api/search?q=" + encodeURIComponent(q), {
          signal: controller.signal,
          headers: sessionKey ? { "X-Clubdeck-Key": sessionKey } : {},
        });
        if (!r.ok) {
          const data = await r.json();
          if (!controller.signal.aborted)
            message(data.message || "Check your YouTube API configuration.");
          return;
        }
        const items: Track[] = await r.json();
        show(
          items.map((t) => ({
            ...t,
            title: decode(t.title),
            artist: decode(t.artist),
          })),
        );
        message("");
      } catch {
        if (!controller.signal.aborted)
          message("Search failed. Check your connection, API key and quota.");
      }
    }, 650);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, configured, sessionKey]);
  function edit(i = -1) {
    const name = prompt("Playlist name", lists[i]?.name || "")?.trim();
    if (name)
      save({
        lists:
          i < 0
            ? [...lists, { name, tracks: queue }]
            : lists.map((l, j) => (i === j ? { ...l, name } : l)),
      });
  }
  function move(i: number, j: number) {
    if (!Number.isInteger(i) || !queue[i]) return;
    const copy = queue.slice();
    copy.splice(j, 0, ...copy.splice(i, 1));
    save({ queue: copy });
  }
  function row(t: Track, i: number, inQueue = false) {
    return (
      <div
        className="row"
        key={i}
        draggable={inQueue}
        onDragStart={(e) =>
          e.dataTransfer.setData("application/clubdeck", String(i))
        }
        onDragOver={(e) => inQueue && e.preventDefault()}
        onDrop={(e) => {
          const v = e.dataTransfer.getData("application/clubdeck");
          if (v && inQueue) move(+v, i);
        }}
      >
        {inQueue && <GripVertical />}
        <Art t={t} />
        <div className="grow min-w-0">
          <h4 className="truncate" title={t.title}>
            {t.title}
          </h4>
          <p className="truncate">{t.artist}</p>
        </div>
        <span>{t.duration ? time(t.duration) : "—"}</span>
        {(["A", "B"] as const).map((s) => (
          <button
            key={s}
            className={s}
            title={"Load on " + s}
            onClick={() => {
              load(s, t);
              if (inQueue) save({ queue: queue.filter((_, j) => i !== j) });
            }}
          >
            {s}
          </button>
        ))}
        {inQueue ? (
          <>
            <button
              disabled={!i}
              title="Move up"
              onClick={() => move(i, i - 1)}
            >
              <ArrowUp />
            </button>
            <button
              title="Remove"
              onClick={() => save({ queue: queue.filter((_, j) => j !== i) })}
            >
              <X />
            </button>
          </>
        ) : (
          <>
            <button
              title="Add to queue"
              onClick={() => save({ queue: [...queue, t] })}
            >
              <Plus />
            </button>
            <a
              aria-label="Open on YouTube"
              target="_blank"
              rel="noopener"
              href={"https://www.youtube.com/watch?v=" + t.id}
            >
              <ExternalLink />
            </a>
          </>
        )}
      </div>
    );
  }
  return (
    <div className="library">
      <section className="panel">
        <div className="tools">
          <button className={!tab ? "on" : ""} onClick={() => choose(false)}>
            <Music2 />
            Library
          </button>
          <button className={tab ? "on" : ""} onClick={() => choose(true)}>
            <Folder />
            Playlists
          </button>
          {tab ? (
            <>
              <button className="ml-auto" onClick={() => file.current?.click()}>
                <Upload />
                Import JSON
              </button>
              <input
                hidden
                type="file"
                accept=".json"
                ref={file}
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (!f) return;
                  try {
                    if (f.size > 2000000) throw Error();
                    const { name, tracks: data } = JSON.parse(await f.text());
                    if (
                      typeof name !== "string" ||
                      !name.trim() ||
                      !Array.isArray(data) ||
                      !data.length
                    )
                      throw Error();
                    const tracks = data.map(
                      ({ id, title, artist, duration }: Track) => {
                        if (
                          typeof id !== "string" ||
                          !/^[\w-]{11}$/.test(id) ||
                          typeof title !== "string" ||
                          typeof artist !== "string" ||
                          !Number.isFinite(duration) ||
                          duration < 0
                        )
                          throw Error();
                        return { id, title, artist, duration };
                      },
                    );
                    save({ lists: [...lists, { name, tracks }] });
                  } catch {
                    alert("Choose a valid CLUBDECK playlist file.");
                  }
                }}
              />
            </>
          ) : (
            <label className="search">
              <Search />
              <input
                type="search"
                placeholder={
                  configured
                    ? "Search YouTube or paste a link"
                    : "Song or link · Enter opens YouTube"
                }
                aria-label="Search music or paste a YouTube link"
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    !e.nativeEvent.isComposing &&
                    !configured &&
                    q &&
                    !linkId(q)
                  )
                    window.open(external, "_blank", "noopener,noreferrer");
                }}
                value={query}
                onChange={(e) => set(e.target.value)}
              />
            </label>
          )}
        </div>
        {tab ? (
          <>
            {!lists.length && (
              <p className="note">
                Save your queue as a playlist or import a JSON file.
              </p>
            )}
            {lists.map((l, i) => (
              <div className="row" key={i}>
                <b className="truncate grow">
                  {l.name} ({l.tracks.length})
                </b>
                <button
                  onClick={() => {
                    if (
                      !queue.length ||
                      confirm("Replace queue with this playlist?")
                    )
                      save({ queue: l.tracks });
                  }}
                >
                  Load
                </button>
                <button title="Rename" onClick={() => edit(i)}>
                  <Pencil />
                </button>
                <a
                  title="Export JSON"
                  download={l.name + ".json"}
                  href={
                    "data:application/json;charset=utf-8," +
                    encodeURIComponent(JSON.stringify(l))
                  }
                >
                  <Download />
                </a>
                <button
                  title="Delete"
                  onClick={() =>
                    confirm("Delete this playlist?") &&
                    save({ lists: lists.filter((_, j) => j !== i) })
                  }
                >
                  <Trash2 />
                </button>
              </div>
            ))}
          </>
        ) : (
          <>
            {q &&
              !linkId(q) &&
              (!configured || (msg && msg !== "Searching YouTube…")) && (
                <div className="searchBackup">
                  <a href={external} target="_blank" rel="noopener noreferrer">
                    Search on YouTube <ExternalLink />
                  </a>
                  <button onClick={settings}>
                    {configured ? "Search settings" : "Enable in-app search"}
                  </button>
                  <p>
                    Copy a video link from YouTube and paste it here to load
                    either deck.
                  </p>
                </div>
              )}
            {msg || !results.length ? (
              <p className="note">
                {msg ||
                  (configured
                    ? "No tracks found"
                    : "No matches in starter tracks")}
              </p>
            ) : (
              results.map((t, i) => row(t, i))
            )}
          </>
        )}
      </section>
      <section className="panel">
        <div className="tools">
          <h3>
            <ListMusic />
            Queue <span>{queue.length}</span>
          </h3>
          <button className="ml-auto" disabled={!queue.length} onClick={next}>
            <Play />
            Next
          </button>
          <button
            disabled={!queue.length}
            onClick={() => {
              edit();
              choose(true);
            }}
          >
            <Save />
            Save
          </button>
          <button
            disabled={!queue.length}
            title="Clear queue"
            onClick={() => confirm("Clear queue?") && save({ queue: [] })}
          >
            <Trash2 />
          </button>
        </div>
        {playing.map((t, i) => (
          <p key={i} className="note truncate">
            Playing · {t.title}
          </p>
        ))}
        {queue.length ? (
          queue.map((t, i) => row(t, i, true))
        ) : (
          <p className="note">Use + in the library to add tracks.</p>
        )}
        <label className="note flex gap-2">
          <input
            type="checkbox"
            checked={auto}
            onChange={() => save({ auto: !auto })}
          />
          Play next automatically
        </label>
      </section>
    </div>
  );
}
