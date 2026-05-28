# AI Friend Fix TODO

## Critical Issues Found
1. `data/friend_chat.json` missing `patterns` key - AI cannot understand any input
2. `generate_friend_chat.js` is empty (0 bytes)
3. `build_friend_chat.js` truncated - missing patterns section and write logic
4. `generate_friend_chat_v2.js` truncated - missing patterns section and write logic
5. `script.js` race condition - FRIEND_PATTERNS may not be loaded when getFriendCategory is called
6. `server.js` detectEmotion doesn't handle negations (e.g. "not sad")

## Fix Steps
- [ ] Step 1: Create working `generate_friend_chat.js` builder script
- [ ] Step 2: Regenerate `data/friend_chat.json` with both categories AND patterns
- [ ] Step 3: Fix `build_friend_chat.js` - complete the truncated file
- [ ] Step 4: Fix `generate_friend_chat_v2.js` - complete the truncated file
- [ ] Step 5: Fix `script.js` - robust pattern loading, remove frontend gatekeeping
- [ ] Step 6: Fix `server.js` - negation handling, fallback robustness
- [ ] Step 7: Test regeneration and validate JSON

