# CLUBDECK

Run with Node 22 or 24 and npm. Install with `npm ci`, then use `npm run dev` and open http://localhost:3000. For a party, run `npm run build` followed by `npm start` and keep the server running.

## Getting music

Paste a YouTube URL into Library and choose A or B. Press play to open the official player. Stop releases the player. If a video blocks embedding, choose another upload. Check your tracks on the party laptop and network in advance.

For online search, enable YouTube Data API v3 in Google Cloud. Restrict the key to that API, put `YOUTUBE_API_KEY=your_key_here` in .env.local and restart the server. The Next.js route keeps the key server-side. Keep this personal workstation private to prevent other users consuming your quota. Alternatively, connect a key in Settings until reload. Use only a trusted local server. Without a key, type a search and press Enter to open YouTube, then paste the video link into Library.

## Performance controls

Select a deck by its letter. Press Space to toggle playback, N for next, M to mute, F for fullscreen and the left or right arrows to seek. The embedded player handles its own keyboard input while focused. Click outside the video to restore workstation shortcuts.

Start both decks manually. Drag the crossfader from A toward B to bring B in and then fade A out. Double-click to restore full channel levels. Pause the outgoing deck after the transition. Settings offers single-deck mode for browsers that interrupt playback. Automatic advancement is skipped if the other deck is playing. Channel volume and master multiply to set the YouTube volume. Changes made inside YouTube can override that setting. Hot cues last for this session. Click an empty slot to mark a time, click again to seek, or Shift-click to clear. CUE returns to the start. Waveforms and meters are decorative. The mixer has no access to stream samples. Use the PlaybackAdapter interface in src/player.ts as a starting point for a separate licensed source.

Queues and named playlists use local browser storage. Export playlists before clearing site data. Auto advance is optional and may require a click in the player.

## Tests

Run `npm test` for strict type checking. With the dev server running, install Chromium via `npx playwright install chromium` or set CHROMIUM to an existing Chromium executable. Run `node smoke.cjs` for browser interactions using a simulated player. Check live playback separately.
