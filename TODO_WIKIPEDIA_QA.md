# Wikipedia Q&A Integration TODO

## Steps
- [x] 1. Add helper functions to server.js: `stripHtml`, `extractTopic`, `fetchWikipediaExtract`, `tryGeminiGeneral`
- [x] 2. Rewrite `answerQuestion()` in server.js with robust Wikipedia pipeline
- [x] 3. Update WebSocket `question` handler fallback message
- [x] 4. Update `commands.json` with common question triggers
- [x] 5. Test with `npm start` and ask sample questions
- [x] 6. Mark complete and attempt_completion

**All tests passed:**
- "who is elon musk" -> Comprehensive Wikipedia answer about Tesla, SpaceX, net worth, birthplace
- "what is photosynthesis" -> Detailed scientific explanation from Wikipedia
- "where is the taj mahal" -> Rich answer about location, history, construction, significance


