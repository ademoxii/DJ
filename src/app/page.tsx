"use client";
import { useState, useEffect, useRef } from "react";
import {
  AudioLines,
  Keyboard,
  Settings,
  Maximize,
  Volume2,
  VolumeX,
  Radio,
  Monitor,
  X,
  ChevronDown,
} from "lucide-react";
import { motion } from "framer-motion";
import { Side, tracks, save, useLibrary } from "../model";
import { useDeck } from "../player";
import { Deck, Art } from "../components/Deck";
import { Mixer } from "../components/Mixer";
import { Library } from "../components/Library";
export default function App() {
  const [side, select] = useState<Side>("A"),
    [master, change] = useState(80),
    [mute, silence] = useState(false),
    [party, setParty] = useState(false),
    [configured, configure] = useState(false);
  const [sessionKey, setSessionKey] = useState("");
  const [checking, setChecking] = useState(false);
  const [keyError, setKeyError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null),
    [help, setHelp] = useState(false);
  const { session, queue, auto } = useLibrary();
  const [mix, fade] = useState(50);
  const [single, setSingle] = useState(false);
  const level = mute ? 0 : master;
  function start(s: Side) {
    select(s);
    if (single) decks[s === "A" ? "B" : "A"].pause();
  }
  function next(s: Side = side) {
    if (queue.length) {
      decks[s].load(queue[0], true);
      save({ queue: queue.slice(1) });
    }
  }
  function end(s: Side) {
    const other = decks[s === "A" ? "B" : "A"];
    if (auto && !other.playing && other.status !== "Loading") next(s);
  }
  // Each half of the fader attenuates one channel, preserving full levels at center.
  const a = useDeck(
    "A",
    tracks[0],
    level * Math.min(1, (100 - mix) / 50),
    () => start("A"),
    () => end("A"),
  );
  const b = useDeck(
    "B",
    tracks[1],
    level * Math.min(1, mix / 50),
    () => start("B"),
    () => end("B"),
  );
  const decks = { A: a, B: b };
  const playing = [a, b].filter((deck) => deck.playing);
  const overlap = [a, b].every(
    (deck) => deck.playing || deck.status === "Loading",
  );
  const d = decks[side];
  function modal(shortcuts = false) {
    setHelp(shortcuts);
    dialog.current?.showModal();
  }
  function fullscreen() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }
  function mode() {
    if (!party) {
      if (overlap) {
        alert(
          "Pause one deck before entering Party Mode so both players stay visible during the transition.",
        );
        return;
      }
      const current = playing[0] || d;
      fade(50);
      select(current.side);
      decks[current === a ? "B" : "A"].stop();
      if (!document.fullscreenElement) fullscreen();
    } else if (document.fullscreenElement) fullscreen();
    setParty(!party);
  }
  useEffect(() => {
    useLibrary.persist.rehydrate();
    fetch("/api/search")
      .then((r) => r.json())
      .then((r) => configure(r.configured))
      .catch(() => {});
  }, []);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        dialog.current?.open ||
        (e.target as HTMLElement).closest(
          "input,select,textarea,[contenteditable]",
        )
      )
        return;
      const k = e.key.toLowerCase();
      if (e.repeat && !k.startsWith("arrow")) return;
      if (
        k === " " &&
        (e.target as HTMLElement).closest("button:focus-visible")
      )
        return;
      switch (k) {
        case " ":
          d.toggle();
          break;
        case "a":
        case "b":
          if (party) d.stop();
          select(k === "a" ? "A" : "B");
          break;
        case "arrowleft":
          d.seek(d.position - 5);
          break;
        case "arrowright":
          d.seek(d.position + 5);
          break;
        case "n":
          next();
          break;
        case "f":
          fullscreen();
          break;
        case "m":
          silence(!mute);
          break;
        case "escape":
          if (document.fullscreenElement) fullscreen();
          else setParty(false);
          break;
        default:
          return;
      }
      e.preventDefault();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  return (
    <main className={party ? "party" : ""}>
      <header>
        <h1>
          <AudioLines />
          CLUB<span>DECK</span>
        </h1>
        <button
          className="session"
          onClick={() => {
            const name = prompt("Session name", session)?.trim();
            if (name) save({ session: name });
          }}
        >
          <span className="truncate">{session}</span>
          <ChevronDown />
        </button>
        <div className="grow" />
        <span className="status">
          <i />
          {playing.length
            ? "Playing " + playing.map((x) => x.side).join(" + ")
            : "Standby"}
        </span>
        <button className="yt" onClick={() => modal()}>
          <i />
          YouTube {configured || sessionKey ? "" : "· Setup"}
        </button>
        <button title="Mute / unmute" onClick={() => silence(!mute)}>
          {level ? <Volume2 /> : <VolumeX />}
          {level}%
        </button>
        <button className="mode" onClick={mode}>
          {party ? <Monitor /> : <Radio />}
          {party ? "Workstation" : "Party Mode"}
        </button>
        <button title="Keyboard shortcuts" onClick={() => modal(true)}>
          <Keyboard />
        </button>
        <button title="Settings" onClick={() => modal()}>
          <Settings />
        </button>
        <button title="Fullscreen" onClick={fullscreen}>
          <Maximize />
        </button>
      </header>
      <div className="workspace">
        <Deck
          d={a}
          active={side === "A"}
          select={() => select("A")}
          next={queue.length ? () => next("A") : undefined}
        />
        <Mixer
          a={a}
          b={b}
          master={level}
          mix={mix}
          fade={fade}
          change={(v) => {
            change(v);
            silence(false);
          }}
          info={() => modal()}
        />
        <Deck
          d={b}
          active={side === "B"}
          select={() => select("B")}
          next={queue.length ? () => next("B") : undefined}
        />
        {party && (
          <motion.aside initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <h2>Up next</h2>
            {queue.map((t, i) => (
              <div key={i} className="row">
                <Art t={t} />
                <div className="truncate">
                  {t.title}
                  <p>{t.artist}</p>
                </div>
              </div>
            ))}
            {!queue.length && "Queue empty"}
          </motion.aside>
        )}
      </div>
      <Library
        configured={configured || !!sessionKey}
        sessionKey={sessionKey}
        playing={playing.map((x) => x.track)}
        load={(s, t) => {
          decks[s].load(t);
          select(s);
        }}
        next={() => next()}
        settings={() => modal()}
      />
      <dialog
        ref={dialog}
        onClose={() => {
          dialog.current?.querySelector("form")?.reset();
          setKeyError("");
        }}
      >
        <button
          title="Close"
          className="float-right"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        {help ? (
          <>
            <h2>Keyboard shortcuts</h2>
            {Object.entries({
              Space: "Play or pause",
              "A / B": "Select deck",
              N: "Play next",
              "← / →": "Seek five seconds",
              M: "Mute or unmute",
              F: "Toggle fullscreen",
              Esc: "Exit fullscreen or close",
            }).map(([k, v]) => (
              <p key={k}>
                {v}
                <b className="float-right">{k}</b>
              </p>
            ))}{" "}
          </>
        ) : (
          <>
            <h2>Settings</h2>
            <h4>
              YouTube search ·{" "}
              {configured
                ? "Server key configured"
                : sessionKey
                  ? "Connected for this session"
                  : "Setup needed"}
            </h4>
            {!configured &&
              (sessionKey ? (
                <button className="keyButton" onClick={() => setSessionKey("")}>
                  Disconnect session key
                </button>
              ) : (
                <>
                  <p>
                    In Google Cloud,{" "}
                    <a
                      href="https://console.cloud.google.com/apis/library/youtube.googleapis.com"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      enable YouTube Data API v3
                    </a>{" "}
                    and{" "}
                    <a
                      href="https://console.cloud.google.com/apis/credentials"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      create an API key
                    </a>{" "}
                    restricted to that API. Enter it here for this tab until
                    reload. The local server uses it to contact Google.
                  </p>
                  <form
                    className="keyForm"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const form = e.currentTarget;
                      const value = String(
                        new FormData(form).get("key") || "",
                      ).trim();
                      setChecking(true);
                      setKeyError("");
                      try {
                        const res = await fetch("/api/search", {
                          method: "POST",
                          headers: { "X-Clubdeck-Key": value },
                        });
                        const data = await res.json();
                        if (res.ok && data.configured) {
                          form.reset();
                          setSessionKey(value);
                        } else
                          setKeyError(
                            data.message || "Check the key and retry.",
                          );
                      } catch {
                        setKeyError(
                          "Could not verify this key. Check the server connection.",
                        );
                      } finally {
                        setChecking(false);
                      }
                    }}
                  >
                    <input
                      type="password"
                      aria-label="YouTube API key"
                      autoComplete="off"
                      placeholder="YouTube API key"
                      name="key"
                      required
                      maxLength={200}
                    />
                    <button className="keyButton" disabled={checking}>
                      {checking ? "Checking…" : "Connect"}
                    </button>
                  </form>
                  {keyError && <p role="alert">{keyError}</p>}
                  <p>
                    For permanent setup, add{" "}
                    <code>YOUTUBE_API_KEY=your_key</code> to .env.local and
                    restart Next.js.
                  </p>
                </>
              ))}
            <h4>Deck transitions</h4>
            <p>
              Press Play on each deck. Drag the crossfader toward the song you
              want to hear. Center keeps both channel levels unchanged.
              Double-click to center. Some browsers may pause a player. Party
              mode uses one deck and centers the fader.
            </p>
            <label>
              <input
                type="checkbox"
                checked={single}
                onChange={() => {
                  if (!single && overlap)
                    decks[side === "A" ? "B" : "A"].pause();
                  setSingle(!single);
                }}
              />{" "}
              Single-deck mode · pause the other deck on play
            </label>
            <p>
              Waveforms and meters are decorative. EQ, gain, headphone routing,
              pitch and sync are unavailable. LOOP repeats the track. Numbers
              repeat bars in 4/4 at the listed BPM, or seconds when marked s.
              Click again to release. YouTube seeking can introduce a gap. Hot
              cues use YouTube seeking. Shift-click clears a cue.
            </p>
            <label>
              <input
                type="checkbox"
                checked={auto}
                onChange={() => save({ auto: !auto })}
              />{" "}
              Play next automatically when the other deck is idle
            </label>
          </>
        )}
      </dialog>
    </main>
  );
}
