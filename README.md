# Voxy

Save your Instagram DMs.

Voxy is a browser extension that saves an Instagram DM chat as a self-contained HTML page or a JSON file. Unofficial; not affiliated with Instagram or Meta.

**Contents:** [Install](#install) · [Export a chat](#export-a-chat) · [Settings](#settings) · [Viewer](#viewer) · [Troubleshooting](#troubleshooting) · [Architecture](#architecture) · [JSON format](#json-format) · [Develop](#develop-and-release) · [Limitations](#limitations)

## Install
You need a Chromium browser such as Chrome or Edge (version 111 or newer). Python 3 is only needed for `build.py`.

1. Download or clone this project and keep the folder somewhere permanent.
2. Open `chrome://extensions` (Edge: `edge://extensions`).
3. Turn on **Developer mode**.
4. Click **Load unpacked** and choose the `extension` folder.
5. Refresh any open Instagram tab.

**Updating:** replace the files, click the reload icon on the extension's card, then refresh Instagram.

## Export a chat
1. Open a chat on instagram.com.
2. Click the download icon beside the call buttons (bottom right if they aren't found).
3. Choose which messages you want.
4. Click **Save as HTML page** or **Save as JSON**.
5. Leave the tab open and don't scroll until it says **Done**.

```mermaid
flowchart LR
    A[Open a chat] --> B[Click the download icon] --> C[Pick a range] --> D{Format}
    D -->|HTML| E[Double-click the file to read it]
    D -->|JSON| F[Open chat-viewer.html and load the file]
```

| Format | Best for |
|---|---|
| HTML | Reading and sharing; viewer and chat in one file |
| JSON | Keeping the data, or processing it with code |

## Update an earlier export
Open the same chat, click **Update a saved file…** and pick the JSON or HTML export. Voxy loads only back to the recent messages already in the file, then adds the new ones.

- The browser downloads a new copy with the same name (it may add `(1)`); it can't overwrite your original.
- Old messages are kept as they are, including ones since unsent. New reactions or edits to them are not picked up.
- The range setting is ignored; Include settings apply to the new messages.

## Settings
| Setting | What it does |
|---|---|
| Whole chat | Exports everything that can be loaded |
| Latest messages | Keeps the newest N messages after the Include filters |
| Between two dates | Includes both days; an empty date means no limit on that side |
| Your name / Their name | Overrides the detected names |
| Photos & videos, Reels & posts, Link messages, Chat notices | Unticking leaves those messages out completely, including their text |
| Embed small previews | Stores small copies of pictures in the file, so they survive expired links |

## Viewer
- Themes, message search and date lines.
- Link cards, with thumbnails when available (YouTube thumbnails come from the video ID).
- Click an avatar to open the profile.
- Dates stay visible while scrolling, arrows jump to either end, and embedded photos open enlarged.
- Click a reply note to jump to the original. It is matched by ID, or else by the quoted text, so repeated messages may match the most recent one.

## Troubleshooting
| Problem | What to try |
|---|---|
| No download icon | Reload the extension, then refresh Instagram with a chat open |
| Icon is at the bottom right | The call buttons weren't found; set Instagram to English |
| "Open a chat and wait for the messages to appear" | Wait for the chat to load, then export again |
| "No messages match your settings" | Widen the range or tick more Include boxes |
| Missing pictures | Turn on Embed small previews and export again; expired links can't be recovered from an old file |
| Fewer messages than expected | Try Whole chat and keep the tab visible |
| A reply isn't clickable | The original may be outside the exported range, or has no matching text |

For other errors, press **F12**, open **Console** and look for `[Voxy]`. Remove private text before sharing a log.

## Architecture
The extension has no server and no background script. Everything runs inside the Instagram tab.

```mermaid
flowchart TD
    subgraph Tab[Instagram tab]
        UI[Popup] --> R[readChat: scroll]
        R --> P[parseBlock: read messages]
        IG[(Page, React and Relay data)] --> P
        P --> B[buildJson: sort, dedupe, filter, embed]
    end
    B --> J[.json file]
    B --> H[toHtml]
    T[viewer.js template] --> H
    H --> O[.html file]
    J -.load.-> V[chat-viewer.html]
```

| File | Role |
|---|---|
| `extension/manifest.json` | Manifest V3; runs both scripts in the page's MAIN world |
| `extension/content.js` | Popup, scrolling, reading, filtering, saving |
| `extension/viewer.js` | Generated copy of the viewer. Do not edit |
| `chat-viewer.html` | Viewer source |
| `build.py` | Regenerates `viewer.js` and zips the extension |

### What happens during an export
```mermaid
sequenceDiagram
    actor You
    participant Ext as content.js
    participant IG as Instagram page
    You->>Ext: Save as HTML or JSON
    loop until enough history is loaded
        Ext->>IG: scroll to top
        IG-->>Ext: older messages
    end
    loop down the chat
        Ext->>IG: scroll and read visible messages
    end
    Ext->>Ext: sort, dedupe, filter, link replies
    opt Embed small previews
        Ext->>IG: fetch pictures from Instagram's servers
    end
    Ext-->>You: downloaded file
```

The MAIN world lets the script read Instagram's internal message data. In `toHtml`, `<` is escaped so a message can't break out of the script tag.

## JSON format
Top level: `exported`, `participants`, `participant_info`, `message_count`, `messages`.
Each message: `id`, `timestamp`, `timestamp_ms`, `sender`, `is_me`, `type`, `text`, and optionally `media`, `share`, `link`, `reply_to`.

## Develop and release
```mermaid
flowchart LR
    A[Edit chat-viewer.html] --> B[python build.py] --> C[Reload extension] --> D[Refresh Instagram]
    E[Edit content.js] --> C
```

`python build.py` (or `python3` / `py`) rebuilds `viewer.js` and writes `dist/voxy-<version>.zip`.

Before a release:
1. Raise `version` in `extension/manifest.json`, then run `build.py`.
2. Test HTML and JSON export, a date range, a number limit and a reply on a real chat.
3. Check that no exported chats are in the commit.
4. Add a `LICENSE` file.

## Host the viewer
The viewer is one HTML file, so no build step or server code is needed.

1. Copy `chat-viewer.html` into an empty folder and rename the copy to `index.html`.
2. Upload that folder at [cloudflare.com/drop](https://cloudflare.com/drop).
3. Claim the deployment within 60 minutes to keep it.

Upload only that folder: everything in it becomes public. Upload again after changing the viewer.

## Limitations
- Relies on Instagram's page structure and private data, so an Instagram update can break it.
- Finding the call buttons needs English labels.
- Instagram media links expire; only embedded previews last, and they are not full-quality originals.
- Very long chats take a long time.
- Instagram's terms restrict automated data collection. Use it on your own chats, at your own risk.

See [PRIVACY.md](PRIVACY.md).
