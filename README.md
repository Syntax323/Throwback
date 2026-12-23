# Throwback

A browser extension that puts YouTube back the way it looked before the AI redesign. Works in Brave, Chrome and other Chromium browsers.

## What it does

- Uses one font across the site, video titles included
- Plain search bar with no "ask a question" prompt and no microphone
- Its own sidebar: Home, History, Playlists, Watch later, Liked videos, and your playlists in a section you can minimise
- "1.6M views • 1 day ago" under videos, with the channel name on its own line
- Create is just a plus
- Video and comments are centered when nothing is showing beside them
- The older pure red (`#F00`) on the logo, tab icon, progress bars and everywhere else
- Hides Shorts, AI features, mixes, merch, end screens and more

Every change has its own switch in the toolbar menu.

## Install

1. Download or clone this repo.
2. Open `brave://extensions` (or `chrome://extensions`) and turn on **Developer mode**.
3. Click **Load unpacked** and pick this folder.
4. Refresh YouTube.

After changing any file, click the reload arrow on the Throwback card, then refresh YouTube.

## Files

| File | Purpose |
| --- | --- |
| `content.js` | Draws the sidebar, reads your playlists, and handles anything that depends on text |
| `content.css` | All styling and hiding. Each setting is a `tb-…` attribute on `<html>` |
| `main.js` | Lets sidebar links switch pages without a full reload |
| `popup.html`, `popup.js` | The settings menu |

To add a setting, put it in `DEFAULTS` in `content.js` and in `GROUPS` in `popup.js`, with the same default in both.

## Privacy

It only runs on youtube.com. Playlists are read from your own playlists page and kept in the browser. Nothing is sent anywhere else.

Not affiliated with YouTube or Google.
