import { NextRequest } from "next/server";
const serverKey = process.env.YOUTUBE_API_KEY?.trim();
class SearchError extends Error {}
function failure(error: unknown) {
  return Response.json(
    {
      message:
        error instanceof SearchError
          ? error.message
          : "Cannot reach YouTube. Check your connection and try again.",
    },
    { status: 502 },
  );
}

async function youtube(
  key: string,
  endpoint: string,
  params: Record<string, string>,
) {
  const r = await fetch(
    "https://www.googleapis.com/youtube/v3/" +
      endpoint +
      "?" +
      new URLSearchParams(params),
    {
      headers: { "X-Goog-Api-Key": key },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    },
  );
  if (!r.ok) {
    const data = await r.json().catch(() => null);
    const reason = data?.error?.errors?.[0]?.reason;
    if (
      r.status === 429 ||
      ["quotaExceeded", "dailyLimitExceeded", "rateLimitExceeded"].includes(
        reason,
      )
    )
      throw new SearchError(
        "YouTube API quota reached. Try later or open YouTube.",
      );
    if (r.status === 400)
      throw new SearchError(
        "Google rejected the request. Check your API key and search text.",
      );
    if (r.status === 403)
      throw new SearchError(
        "Google denied access. Enable YouTube Data API v3 and check the key restrictions.",
      );
    throw new Error();
  }
  return (await r.json()).items;
}
export async function POST(req: NextRequest) {
  const key = req.headers.get("x-clubdeck-key")?.trim();
  if (!key)
    return Response.json({ message: "Enter an API key." }, { status: 400 });
  try {
    await youtube(key, "videos", { part: "id", id: "J2X5mJ3HDYE" });
    return Response.json({ configured: true });
  } catch (error) {
    return failure(error);
  }
}
export async function GET(req: NextRequest) {
  const key = serverKey || req.headers.get("x-clubdeck-key")?.trim();
  const q = req.nextUrl.searchParams.get("q")?.trim().slice(0, 160);
  if (!q) return Response.json({ configured: !!key });
  if (!key) return Response.json([], { status: 503 });
  try {
    const items = await youtube(key, "search", {
      q,
      part: "snippet",
      type: "video",
      videoEmbeddable: "true",
      maxResults: "20",
    });
    type Item = {
      id: { videoId: string };
      snippet: { title: string; channelTitle: string };
    };
    const times: Record<string, number> = {};
    if (items.length)
      try {
        for (const video of await youtube(key, "videos", {
          id: items.map((i: Item) => i.id.videoId).join(","),
          part: "contentDetails",
        })) {
          const m = video.contentDetails.duration.match(
            /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/,
          );
          if (m)
            times[video.id] =
              (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0);
        }
      } catch {}
    return Response.json(
      items.map(({ id: { videoId: id }, snippet: s }: Item) => ({
        id,
        title: s.title,
        artist: s.channelTitle,
        duration: times[id] || 0,
      })),
      {
        headers: {
          "Cache-Control": "private,max-age=900",
          Vary: "X-Clubdeck-Key",
        },
      },
    );
  } catch (error) {
    return failure(error);
  }
}
