import { create } from "zustand";
import { persist } from "zustand/middleware";
export type Side = "A" | "B";
export type Track = {
  id: string;
  title: string;
  artist: string;
  duration: number;
  bpm?: number;
  key?: string;
};
export const tracks: Track[] = [
  {
    id: "J2X5mJ3HDYE",
    title: "Invincible",
    artist: "DEAF KEV",
    duration: 274,
    bpm: 100,
  },
  {
    id: "K4DyBUG242c",
    title: "On & On",
    artist: "Cartoon, Jéja ft. Daniel Levi",
    duration: 208,
    bpm: 174,
  },
  {
    id: "TW9d8vYrVFQ",
    title: "Sky High",
    artist: "Elektronomia",
    duration: 238,
    bpm: 128,
  },
  {
    id: "60ItHLz5WEA",
    title: "Faded",
    artist: "Alan Walker",
    duration: 213,
    bpm: 90,
    key: "D♯m",
  },
  {
    id: "3nQNiWdeH2Q",
    title: "Heroes Tonight",
    artist: "Janji ft. Johnning",
    duration: 209,
  },
  { id: "p7ZsBPK656s", title: "Blank", artist: "Disfigure", duration: 210 },
];
export const time = (s: number) =>
  [Math.floor(s / 60), Math.floor(s % 60)]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
export const thumbnail = (t: Track) =>
  "https://i.ytimg.com/vi/" + t.id + "/mqdefault.jpg";
export function linkId(q: string) {
  try {
    const u = new URL(q);
    const id =
      u.hostname === "youtu.be"
        ? u.pathname.slice(1)
        : /(^|\.)youtube\.com$/.test(u.hostname)
          ? u.searchParams.get("v") || u.pathname.split("/")[2]
          : "";
    if (id && /^[\w-]{11}$/.test(id)) return id;
  } catch {}
}
export const useLibrary = create(
  persist(
    () => ({
      queue: tracks.slice(2, 5),
      lists: [] as { name: string; tracks: Track[] }[],
      session: "Night Session",
      auto: false,
    }),
    { name: "clubdeck-v1", skipHydration: true },
  ),
);
export const save = useLibrary.setState;
