# AI Friend Conversation System - Implementation TODO

## Progress Tracker

- [x] Step 1: Create `data/friend_chat.json` bilingual conversation database
- [x] Step 2: Update `index.html` - add language badge, update hint text
- [x] Step 3: Update `style.css` - add friend mode character styling, language badge
- [x] Step 4: Update `script.js` - friend chat routing, language switch, TTS lang updates
- [x] Step 5: Update `server.js` - backend parsing, friend response logic, emotion detection
- [x] Step 6: Update `commands.json` - fallback friend chat entries
- [x] Step 7: Test and verify English/Hindi voice commands work end-to-end

## Implementation Notes

### Backend (server.js)
- Added `friend_chat` type handling in WebSocket message handler.
- `parseCommand` returns `{ type: 'friend_chat', text, ws, lang }` for matched patterns.
- `getFriendChatResponse` picks random responses, injects dynamic values (`{{day}}`, `{{name}}`), and maintains conversation history per connection.
- `detectEmotion` provides fallback emotion detection when no explicit pattern matches.

### Frontend (script.js)
- `FRIEND_PATTERNS` loaded asynchronously from `data/friend_chat.json`.
- `handleFriendChat` switches UI to Friend Mode and sends command to backend.
- `handleLanguageSwitch` updates `localStorage`, TTS language, and restarts recognition.
- `setCharacter` now properly removes `'friend'` class to avoid visual stuck states.
- Voice recognition now stays active in `friend` stage.

### Data (data/friend_chat.json)
- 17 conversation categories in both English (`en`) and Hindi (`hi`).
- Covers: greetings (morning/night/general), how_are_you, what_are_you_doing, what_day_is_today, identity, do_you_miss_me, emotions (sad, happy, angry, lonely, bored), motivation, jokes, talk_to_me, love/appreciation, language_switch_confirm.
- Patterns for both languages to enable voice command matching.

### Styling (style.css)
- `.character.friend` uses warm pink/red glow theme to differentiate from idle (yellow) and medical (green).

### Fallbacks (commands.json)
- Added static fallback entries for `tell me a joke`, `motivate me`, `i love you` to ensure resilience if pattern JSON fails to load.

## How to Test

1. Start the server: `node server.js`
2. Open browser to `http://localhost:8000`
3. Say **"hello pika"** to activate
4. Try English friend chat:
   - "How are you?"
   - "Tell me a joke"
   - "I am sad"
   - "Motivate me"
   - "Who are you?"
   - "Good morning"
   - "Good night"
5. Try language switch:
   - "Change Language to Hindi"
6. Try Hindi friend chat:
   - "आप कैसे हो?"
   - "मुझे हँसाओ"
   - "मुझे मोटिवेट करो"
   - "मैं उदास हूँ"
7. Switch back:
   - "Change Language to English"

