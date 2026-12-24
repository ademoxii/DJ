import { useEffect, useRef, useState } from "react";
import { Track, Side } from "./model";
let api: Promise<void> | undefined;
function youtube() {
  return (api ??= new Promise<void>((resolve, reject) => {
    const w = window as Window & { onYouTubeIframeAPIReady?: () => void };
    if (typeof YT !== "undefined" && YT.Player) return resolve();
    const script = document.createElement("script");
    const timer = setTimeout(() => {
      script.remove();
      api = undefined;
      reject();
    }, 12000);
    w.onYouTubeIframeAPIReady = () => {
      clearTimeout(timer);
      resolve();
    };
    script.onerror = () => {
      clearTimeout(timer);
      api = undefined;
      reject();
    };
    script.src = "https://www.youtube.com/iframe_api";
    document.head.append(script);
  }));
}
export interface PlaybackAdapter {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  setVolume(volume: number): void;
  getCurrentTime(): number;
  getDuration(): number;
  destroy(): void;
}
export function useDeck(
  side: Side,
  initial: Track,
  master: number,
  onStart: () => void,
  onEnd: () => void,
) {
  const [track, setTrack] = useState(initial),
    [position, setPosition] = useState(0),
    [volume, setVolume] = useState(85);
  const [status, state] = useState("Ready"),
    [error, setError] = useState(""),
    [mounted, mount] = useState(false);
  const host = useRef<HTMLDivElement>(null),
    player = useRef<PlaybackAdapter | null>(null),
    generation = useRef(0),
    timer = useRef(0);
  const latest = useRef({ onStart, onEnd, level: 0 });
  useEffect(() => {
    latest.current = {
      onStart,
      onEnd,
      level: Math.round((volume * master) / 100),
    };
  });
  useEffect(() => {
    player.current?.setVolume(Math.round((volume * master) / 100));
  }, [volume, master]);
  // Zero means repeat the entire video. Each deck owns its own loop.
  type Loop = { size: number; start: number; end: number };
  const loopRef = useRef<Loop | null>(null);
  const [loop, setLoop] = useState<Loop | null>(null);
  function updateLoop(value: Loop | null) {
    loopRef.current = value;
    setLoop(value);
  }
  function toggleLoop(size: number) {
    if (loop?.size === size) {
      updateLoop(null);
      return;
    }
    if (size === 0) {
      updateLoop({ size, start: 0, end: Infinity });
      return;
    }
    const start = loop?.size
      ? loop.start
      : status === "Ended"
        ? 0
        : (player.current?.getCurrentTime() ?? position);
    const end = start + size * (track.bpm ? 240 / track.bpm : 1);
    updateLoop({ size, start, end });
  }
  function reset() {
    generation.current++;
    clearTimeout(timer.current);
    player.current?.destroy();
    player.current = null;
    host.current?.replaceChildren();
  }
  useEffect(() => () => reset(), []);
  function stop() {
    updateLoop(null);
    reset();
    mount(false);
    state("Ready");
    setPosition(0);
    setError("");
  }
  function pause() {
    if (player.current) player.current.pauseVideo();
    else if (mounted) stop();
  }
  function seek(s: number) {
    const v = Math.max(0, Math.min(track.duration || Infinity, s));
    if (loop && (v < loop.start || v >= loop.end)) updateLoop(null);
    player.current?.seekTo(v, true);
    setPosition(v);
  }
  async function open(t: Track, start: number) {
    reset();
    const token = generation.current;
    const valid = () => token === generation.current;
    latest.current.onStart();
    mount(true);
    state("Loading");
    setError("");
    const fail = (msg: string) => {
      if (valid()) {
        reset();
        mount(false);
        updateLoop(null);
        state("Error");
        setError(msg);
      }
    };
    timer.current = window.setTimeout(
      () => fail("Player timed out. Check your connection and retry."),
      22000,
    );
    try {
      await youtube();
      if (!valid() || !host.current) return;
      const el = document.createElement("div");
      host.current.replaceChildren(el);
      let instance: YT.Player;
      const blocked = () => {
        if (valid()) {
          clearTimeout(timer.current);
          state("Paused");
          setError("Press play in the YouTube player to continue.");
        }
      };
      instance = new YT.Player(el, {
        width: "100%",
        height: "100%",
        videoId: t.id,
        playerVars: {
          playsinline: 1,
          origin: location.origin,
          start: Math.floor(start),
        },
        events: {
          onReady: () => {
            if (!valid()) {
              instance.destroy();
              return;
            }
            player.current = instance;
            instance.setVolume(latest.current.level);
            clearTimeout(timer.current);
            timer.current = window.setTimeout(blocked, 6000);
            instance.playVideo();
          },
          onAutoplayBlocked: blocked,
          onError: ({ data }) =>
            fail("YouTube error " + data + ". Retry or choose another track."),
          onStateChange: ({ data }: YT.OnStateChangeEvent) => {
            if (!valid()) return;
            if (data === 1) {
              const metadata = instance.getVideoData();
              if (metadata?.title && t.artist === "Direct link")
                setTrack((old) => ({
                  ...old,
                  title: metadata.title,
                  artist: metadata.author || old.artist,
                }));
              clearTimeout(timer.current);
              latest.current.onStart();
              state("Playing");
              setError("");
            }
            if (data === 2) {
              clearTimeout(timer.current);
              state("Paused");
            }
            if (data === 3) state("Buffering");
            if (data === 0) {
              clearTimeout(timer.current);
              const repeat = loopRef.current;
              if (repeat) {
                instance.seekTo(repeat.start, true);
                instance.playVideo();
                return;
              }
              state("Ended");
              latest.current.onEnd();
            }
          },
        } as YT.Events,
      });
    } catch {
      fail("Cannot reach YouTube. Check your connection and retry.");
    }
  }
  useEffect(() => {
    if (!mounted) return;
    let lastSeek = -Infinity;
    const id = setInterval(
      () => {
        const p = player.current;
        if (!p) return;
        const duration = p.getDuration();
        if (duration > 0 && duration !== track.duration)
          setTrack((old) => ({ ...old, duration }));
        const now = p.getCurrentTime() || 0;
        if (
          loop?.size &&
          loopRef.current === loop &&
          status === "Playing" &&
          now >= loop.end
        ) {
          // Avoid flooding the iframe while it completes an asynchronous seek.
          if (performance.now() - lastSeek > 650) {
            lastSeek = performance.now();
            p.seekTo(loop.start, true);
            setPosition(loop.start);
          }
        } else setPosition(now);
      },
      loop?.size ? 60 : 300,
    );
    return () => clearInterval(id);
  }, [mounted, track.duration, loop, status]);
  function load(t: Track, play = false) {
    stop();
    setTrack(t);
    if (play) void open(t, 0);
  }
  const playing = status === "Playing" || status === "Buffering";
  function toggle() {
    if (playing || status === "Loading") pause();
    else if (player.current) {
      latest.current.onStart();
      player.current.playVideo();
    } else void open(track, position);
  }
  return {
    side,
    loop,
    toggleLoop,
    track,
    position,
    volume,
    output: Math.round((volume * master) / 100),
    setVolume,
    playing,
    status,
    error,
    host,
    mounted,
    stop,
    pause,
    seek,
    load,
    toggle,
  };
}
export type DeckState = ReturnType<typeof useDeck>;
