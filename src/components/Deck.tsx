import {
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Square,
  Repeat2,
  LoaderCircle,
} from "lucide-react";
import { memo, useState } from "react";
import { Track, thumbnail, time } from "../model";
import { DeckState } from "../player";
export function Art({ t }: { t: Track }) {
  return (
    <div
      className="art"
      style={
        {
          "--h": ((t.id.charCodeAt(0) * 43) % 360) + "deg",
        } as React.CSSProperties
      }
    >
      <img
        key={t.id}
        src={thumbnail(t)}
        alt=""
        onError={(e) => (e.currentTarget.hidden = true)}
      />
    </div>
  );
}
const Bars = memo(function Bars({ seed }: { seed: number }) {
  let n = seed;
  const random = () => (n = (n * 16807) % 2147483647) / 2147483647;
  return (
    <svg viewBox="0 0 800 100" preserveAspectRatio="none" aria-hidden>
      {Array.from({ length: 260 }, (_, i) => {
        const h =
          (0.38 + 0.62 * random()) *
          (0.65 + 0.25 * Math.sin(i * 0.17) + 0.1 * Math.sin(i * 0.5)) *
          48;
        return (
          <rect
            key={i}
            x={i * 3.08}
            width="2.25"
            y={(50 - h).toFixed(3)}
            height={(h * (1.5 + random() * 0.65)).toFixed(3)}
            fill="currentColor"
          />
        );
      })}
    </svg>
  );
});
export function Wave({ d }: { d: DeckState }) {
  const pct = (d.position / (d.track.duration || Infinity)) * 100;
  return (
    <div className="wave" title="Decorative waveform • drag to seek">
      <Bars seed={d.track.id.charCodeAt(0) + 1} />
      <i style={{ left: pct + "%" }} />
      <input
        type="range"
        aria-label={"Seek " + d.side}
        min={0}
        max={d.track.duration}
        disabled={!d.track.duration}
        value={Math.min(d.track.duration, d.position)}
        onChange={(e) => d.seek(+e.target.value)}
      />
    </div>
  );
}
export function Deck({
  d,
  active,
  select,
  next,
}: {
  d: DeckState;
  active: boolean;
  select: () => void;
  next?: () => void;
}) {
  const { side, track: t } = d;
  const [points, set] = useState<Record<string, number[]>>({});
  const cues = points[t.id] || [];
  return (
    <section
      className={"deck panel " + side + (active ? " selected" : "")}
      onPointerDown={select}
    >
      <div className="flex items-center gap-3">
        <button
          className="badge"
          aria-pressed={active}
          title={"Select deck " + side}
          onClick={select}
        >
          {side}
        </button>
        <Art t={t} />
        <div className="grow min-w-0">
          <h2 className="truncate" title={t.title}>
            {t.title}
          </h2>
          <p className="truncate">{t.artist}</p>
        </div>
        <div className="tempo">
          {t.bpm ?? "—"} <small>BPM</small>
          <p>{t.key || "—"} KEY</p>
        </div>
      </div>
      <Wave d={d} />
      <div className="times flex justify-between">
        <span>{time(d.position)}</span>
        <b>● &nbsp;{d.status}</b>
        <span>−{time(Math.max(0, t.duration - d.position))}</span>
      </div>
      <div className={"bay " + (d.mounted ? "loaded" : "")}>
        <div className="pads">
          <small>HOT CUE</small>
          {[0, 1, 2, 3].map((i) => (
            <button
              key={i}
              className={cues[i] != null ? "marked" : ""}
              title={
                cues[i] != null
                  ? "Jump to " + time(cues[i]) + " • Shift-click to clear"
                  : "Set cue " + (i + 1)
              }
              onClick={(e) => {
                if (cues[i] != null && !e.shiftKey) d.seek(cues[i]);
                else {
                  const c = cues.slice();
                  if (e.shiftKey) delete c[i];
                  else c[i] = d.position;
                  set({ ...points, [t.id]: c });
                }
              }}
            >
              {i + 1}
            </button>
          ))}
        </div>
        <div
          className="disc"
          style={
            {
              "--angle": (360 * d.position) / (t.duration || Infinity) + "deg",
            } as React.CSSProperties
          }
        >
          <div className="vinyl">
            <div className="label">{side}</div>
          </div>
        </div>
        <div className="video" ref={d.host} />
        {d.mounted && (
          <div
            className={"mini " + (d.playing ? "spinning" : "")}
            style={
              {
                "--angle":
                  (360 * d.position) / (t.duration || Infinity) + "deg",
              } as React.CSSProperties
            }
          >
            <div className="vinyl" />
          </div>
        )}
        <div className="pitch" title="Pitch unavailable on YouTube">
          <small>PITCH</small>
          <div className="rail">
            <i />
          </div>
          <span>0.0%</span>
        </div>
      </div>
      {d.error && <p role="alert">{d.error}</p>}
      <div className="loops flex gap-1.5">
        <button
          className="repeat"
          title="Repeat entire track"
          aria-label={"Repeat track " + side}
          aria-pressed={d.loop?.size === 0}
          onClick={() => d.toggleLoop(0)}
        >
          <Repeat2 /> {d.loop?.size === 0 ? "ALL" : "LOOP"}
        </button>
        {[1, 2, 4, 8].map((n) => (
          <button
            key={n}
            title={
              n +
              (t.bpm ? " bars at " + t.bpm + " BPM" : " seconds") +
              " · click again to release"
            }
            aria-pressed={d.loop?.size === n}
            onClick={() => d.toggleLoop(n)}
          >
            {n}
            {t.bpm ? "" : "s"}
          </button>
        ))}
        <button disabled>SYNC</button>
      </div>
      <div className="transport flex gap-2">
        <button title="Restart" onClick={() => d.seek(0)}>
          <SkipBack />
        </button>
        <button
          className="cue"
          title="Pause and return to start"
          onClick={() => {
            d.pause();
            d.seek(0);
          }}
        >
          CUE
        </button>
        <button
          className="play"
          title={(d.playing ? "Pause " : "Play ") + side}
          onClick={d.toggle}
        >
          {d.status === "Loading" ? (
            <LoaderCircle className="animate-spin" />
          ) : d.playing ? (
            <Pause fill="currentColor" />
          ) : (
            <Play fill="currentColor" />
          )}
        </button>
        <button title="Stop" onClick={d.stop}>
          <Square />
        </button>
        <button title="Next queued track" disabled={!next} onClick={next}>
          <SkipForward />
        </button>
      </div>
    </section>
  );
}
