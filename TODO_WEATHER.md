# Weather Command Implementation Plan

## Task
Make weather command work properly. When user says "tell weather of [place]", PIKA will tell that place's weather using OpenWeatherMap API key: `8f7c174072341300fcec5639e95b2aca`.

## Information Gathered
- **Project**: PIKA is a voice-activated AI assistant with Node.js backend (`server.js`) and frontend (`script.js`, `index.html`).
- **Command Flow**: Speech input → `script.js` (WebSocket) → `server.js` (`parseCommand()`) → response spoken back.
- **Current State**: No weather command exists at all.
- **API Key**: `8f7c174072341300fcec5639e95b2aca` is an OpenWeatherMap API key.
- **Dynamic Commands**: Project already supports dynamic parsing (e.g., `search about [topic]`, `play [song]`, `close [app]`).
- **Backend API calls**: `server.js` already has `httpsGetJson()` for HTTPS requests.

## Plan

### Step 1: Add Weather Fetching Logic in `server.js`
- Create `fetchWeather(city)` async function calling:
  `https://api.openweathermap.org/data/2.5/weather?q={city}&appid=8f7c174072341300fcec5639e95b2aca&units=metric`
- Parse JSON and format friendly spoken response with:
  - Temperature (°C)
  - Weather condition (e.g., clear sky, rain)
  - Humidity (%)
  - Feels-like temperature
  - Wind speed

### Step 2: Add Weather Command Parsing in `parseCommand()`
- Detect patterns:
  - `"tell weather of [place]"`
  - `"weather of [place]"`
  - `"weather in [place]"`
  - `"what is the weather in [place]"`
  - `"what's the weather in [place]"`
- Extract city name dynamically.
- Return `{ type: 'weather', city: '...' }`

### Step 3: Handle `'weather'` Type in WebSocket Message Handler
- In `wss.on('connection', ...)`, add handler for `parsed.type === 'weather'`
- Call `fetchWeather(parsed.city)` and send result via WebSocket

### Step 4: Add Static Command Entry in `commands.json`
- Add `"weather"` entry for cases where user just says "weather" without a place.

## Files to Edit
- `server.js` — Main backend logic
- `commands.json` — Static command entry

## Follow-up Steps
- Save changes and test with: `"tell weather of Delhi"` or `"weather in London"`

