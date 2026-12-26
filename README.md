# Twitch Ad Detector

A small Manifest V3 extension for Chromium browsers (Chrome, Opera GX, Edge, Brave) that detects whether twitch.tv is playing a stream or an ad. While an ad runs, it shows the live stream in the main player instead and keeps the ad hidden underneath.

## Features

- Detects ads via Twitch's ad markers in the player.
- Shows the live stream in the main player during an ad (using Twitch's small preview feed).
- Backup feed: if the preview is missing, the channel's embedded player is used instead.
- Status badge on the page and on the toolbar icon, including which method is active.
- Twitch's volume slider and mute button keep working; clicks on the video area are blocked during an ad, the bottom controls stay usable.
- Keeps playing when the tab is in the background.

## Install

1. Download or clone this repository.
2. Open `chrome://extensions` (or `opera://extensions`) and enable **Developer mode**.
3. Click **Load unpacked** and select the project folder.
4. Reload your Twitch tab.

## Indicator

| Toolbar | On-page badge | Meaning |
| --- | --- | --- |
| PRV | Ad hidden - method: preview feed | Twitch's preview feed is shown |
| EMB | Ad hidden - method: embed backup | Embedded player is shown |
| AD | Ad playing - no swap active | No feed available yet |
| LIVE | Stream playing | No ad |

## Settings

Edit the constants at the top of the swap section in `content.js`:

- `SHOW_AD_PIP` - show the ad in a small box bottom right
- `CONTROLS_HEIGHT` - pixels at the bottom left free for Twitch controls
- `USE_EMBED_FALLBACK` - enable or disable the backup feed
- `FALLBACK_DELAY_MS` - wait time before the backup feed starts

## Limitations

- Twitch changes its player markup often, so the selectors (`pbyp-player-instance`, `video-ad-label`, `.video-player__container`) can break.
- The preview feed is low resolution because Twitch loads a small rendition for it.
- The ad still plays hidden underneath; this extension does not block or shorten ads.
- The embed backup is a separate player and may show its own ads; its volume is not linked to Twitch's slider.

## Disclaimer

Not affiliated with or endorsed by Twitch. Twitch's terms of service may restrict altering how ads are displayed. Use at your own risk.

## License

MIT, see [LICENSE](LICENSE).
