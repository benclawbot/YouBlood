# YouBlood

[Open YouBlood](https://youblood.benclawbot.chatgpt.site/) · [Upstream Bloodify](https://github.com/awesamarth/bloodify) · [MIT license](./LICENSE)

[![YouBlood](./dist/art/hero.webp)](https://youblood.benclawbot.chatgpt.site/)

Play public or unlisted YouTube playlists from your browser or a macOS WebKit window. No Spotify credentials, API key or app account required.

## Install YouBlood

[Open the installation screen](https://youblood.benclawbot.chatgpt.site/?install=1) directly in your browser. Choose **Install YouBlood** if offered.

- **Android** — Open in Chrome. In the ⋮ menu, choose **Install and create shortcut** or **Add to Home screen**, then **Install**.
- **iPhone and iPad** — Open in Safari. Tap **Share**, **Add to Home Screen**, then **Add**. Enable **Open as Web App** if shown.
- **Desktop** — Use the install icon in Chrome or Edge, or **File → Add to Dock** in Safari on a Mac.

The installed app opens in its own window. After a successful first online load, the service worker keeps the interface, icons, fonts and editorial art available offline. You can browse saved playlists and choose audio files from this device. YouTube playback and title lookups require a connection. YouBlood never caches YouTube streams or copies local audio files into its offline cache.

## Play a list

1. Copy a playlist link in YouTube or YouTube Music. A watch link with `list=` also works.
2. Select **Import playlist**, paste the link, optionally name the list, and choose **Import and open**.
3. Press Play, or choose a row in the queue. On devices that require a gesture, press play inside YouTube.

Search filters the local library and featured collections. You can rename and remove saved lists, mark favorites and return to recently played playlists. Changes stay in the current browser profile and never edit your YouTube account. Videos, ads, availability and queue length are controlled by YouTube. Use **Open on YouTube** when embedding is disabled. Private playlists, Watch Later, offline video, account sync and downloads are unsupported.

**Local files** accepts browser-supported audio. These files stay in the tab and must be selected again after reload. Press **?** for shortcuts, **V** for visuals or **F** for full screen.

## Visualizer

[Preview the animated effects](https://youblood.benclawbot.chatgpt.site/#visualizer) without starting playback. In Now playing, use the waveform button to show or hide the visualizer. Choose **Blood Drops**, **Melt**, **Minimal**, **Spectrum** or **Orbit** below the canvas. YouBlood remembers visibility, effect and speed. Reduced motion defaults to **Calm**. Select **Still** to freeze the picture.

- **YouTube** keeps the video visible. The animation uses playback state and time. It keeps moving through delayed timestamp updates. Default pulses are generated visually and do not measure the beat of a YouTube track.
- **Speaker sync** is optional in supported browsers. During playback, select **Playback → Turn on mic sync**. The microphone hears nearby sounds, including voices. Frequency analysis stays in memory on your device. Nothing is recorded to disk or uploaded. Tap **Mic on** to stop. Pausing, hiding the app or leaving the visualizer turns it off.
- **Local files** use Web Audio frequency data from the playing file without a microphone.

## Run and test

Serve the static files using localhost or HTTPS. Opening the HTML directly from disk prevents a reliable YouTube referrer.

```sh
python3 -m http.server 8000 --directory dist
# Visit http://localhost:8000 in a browser.
node --test tests/*.test.mjs
```

The browser app uses the [YouTube IFrame API](https://developers.google.com/youtube/iframe_api_reference) and looks up visible titles with YouTube oEmbed. A blocked title lookup falls back to numbered entries. No audio is extracted. YouTube receives player and metadata requests when you open a list. See the [YouTube terms](https://www.youtube.com/t/terms) and [Google privacy policy](https://policies.google.com/privacy).

## Updating the PWA

Keep the manifest, service worker and app together at the root of the HTTPS origin. Update the asset list in `dist/sw.js` when adding files and bump its release string whenever the cached UI changes. The worker activates without forcing a page refresh. Reopen the player to load the updated interface. The tests check the manifest, PNG dimensions, browser prompt lifecycle and offline fetch behavior.

## macOS

On macOS 15 or later with Xcode Command Line Tools installed, run the original build entry point.

```sh
bash app/bloodify/build.sh
open out/YouBlood.app
```

This builds an ad hoc signed Cocoa and WKWebView container. It opens the hosted HTTPS edition and needs an internet connection. Change `Home` in [main.m](app/youblood/mac/main.m) for your own deployment. It has its own local data store. The Mac container has not been built or tested on macOS here.

## What changed

YouBlood replaces the default Spotify build path with a YouTube playlist player. The shared UI in [dist](dist/) adapts Bloodify’s library, keyboard controls and queue for browsers. Its Canvas visualizer adapts the Minimal line sphere and the swirling color of Melt. Blood Drops is an original liquid renderer using smoothly joined height fields and a precomputed reflection map. The app uses Bloodify’s Geist and Instrument Serif builds and several original covers. The new editorial pictures are illustrations for collections, independent of the videos.

Upstream sources remain for reference and merging. The old Blood player, librespot, Soloist and decoder are excluded from both YouBlood targets. Historical instructions are in [the upstream README](https://github.com/awesamarth/bloodify/tree/cbca4f549961171485ee5fec2ccff5d5eca50275). The separate legacy build script targets Bloodify only.

Bloodify © 2026 Awesamarth. See [LICENSE](LICENSE), [upstream notices](NOTICE) and [font licenses](dist/fonts/). YouBlood is independent of YouTube and the featured creators.
