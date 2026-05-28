const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const https = require('https');
const WebSocket = require('ws');
const { exec } = require('child_process');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const medicalData = require('./medical_db.js');

const PORT = 8000;
let actualPort = PORT;
const PUBLIC_DIR = __dirname;
let lastScreenshotPath = null;
const COMMANDS_FILE = path.join(__dirname, 'commands.json');

function loadJSON(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

let commandMap = loadJSON(COMMANDS_FILE, {});
let commandKeys = Object.keys(commandMap).sort((a, b) => b.length - a.length);

function reloadCommands() {
  commandMap = loadJSON(COMMANDS_FILE, commandMap || {});
  commandKeys = Object.keys(commandMap || {}).sort((a, b) => b.length - a.length);
}

function send(res, status, body, contentType = 'text/plain; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': contentType });
  res.end(body);
}

function getContentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.html': return 'text/html; charset=utf-8';
    case '.css': return 'text/css; charset=utf-8';
    case '.js': return 'application/javascript; charset=utf-8';
    case '.json': return 'application/json; charset=utf-8';
    case '.png': return 'image/png';
    case '.jpg':
    case '.jpeg': return 'image/jpeg';
    case '.svg': return 'image/svg+xml';
    case '.mp3': return 'audio/mpeg';
    case '.wav': return 'audio/wav';
    default: return 'application/octet-stream';
  }
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === '/') pathname = '/index.html';

  const filePath = path.join(PUBLIC_DIR, pathname);
  if (!filePath.startsWith(PUBLIC_DIR)) return send(res, 403, 'Forbidden');

  fs.readFile(filePath, (err, data) => {
    if (err) return send(res, 404, 'Not Found');
    send(res, 200, data, getContentType(filePath));
  });
});

const wss = new WebSocket.Server({ server });
const connections = new Map();

function openURLWin(url) {
  exec(`start "" "${url}"`);
}

function openChromeWin(url) {
  const chromePaths = [
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'Application', 'chrome.exe') : null,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
  ].filter(Boolean);
  const found = chromePaths.find(p => {
    try { return fs.existsSync(p); } catch { return false; }
  });
  if (found) exec(`start "" "${found}" --new-window "${url}"`);
  else exec(`start chrome "${url}"`);
}

function ensureDir(dirPath) {
  try { fs.mkdirSync(dirPath, { recursive: true }); } catch {}
}

function takeScreenshotWin() {
  return new Promise((resolve) => {
    const outDir = path.join(__dirname, 'screenshots');
    ensureDir(outDir);
    const filename = `screenshot-${new Date().toISOString().replace(/[:.]/g, '-')}.png`;
    const outPath = path.join(outDir, filename);

    const psScript = [
      'Add-Type -AssemblyName System.Windows.Forms',
      'Add-Type -AssemblyName System.Drawing',
      '$b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds',
      '$bmp = New-Object System.Drawing.Bitmap($b.Width, $b.Height)',
      '$g = [System.Drawing.Graphics]::FromImage($bmp)',
      '$g.CopyFromScreen($b.Location, [System.Drawing.Point]::Empty, $b.Size)',
      `$bmp.Save('${outPath.replace(/\\/g, '\\\\')}')`,
      '$g.Dispose()',
      '$bmp.Dispose()'
    ].join('; ');

    exec(`powershell -NoProfile -ExecutionPolicy Bypass -Command "${psScript.replace(/"/g, '\\"')}"`, (err) => {
      if (err) return resolve({ ok: false, path: null });
      lastScreenshotPath = outPath;
      resolve({ ok: true, path: outPath });
    });
  });
}

function showLastScreenshotWin() {
  if (!lastScreenshotPath) return false;
  try {
    if (!fs.existsSync(lastScreenshotPath)) return false;
  } catch {
    return false;
  }
  exec(`start "" "${lastScreenshotPath}"`);
  return true;
}

function deleteScreenshotWin() {
  if (!lastScreenshotPath) {
    return { ok: false, reason: 'No screenshot to delete' };
  }
  try {
    if (fs.existsSync(lastScreenshotPath)) {
      fs.unlinkSync(lastScreenshotPath);
      lastScreenshotPath = null;
      return { ok: true };
    } else {
      lastScreenshotPath = null;
      return { ok: false, reason: 'File already gone' };
    }
  } catch (err) {
    return { ok: false, reason: err.message };
  }
}

function openAppWin(app) {
  exec(`start "" "${app}"`);
}

function systemInfo() {
  const total = os.totalmem();
  const free = os.freemem();
  const used = total - free;
  const toMB = (n) => Math.round(n / 1024 / 1024);
  return `OS: ${os.type()} (${os.platform()})\nCPU cores: ${os.cpus().length}\nRAM used: ${toMB(used)} MB / ${toMB(total)} MB`;
}

function normalize(text) {
  return String(text || '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function httpsGetJson(url, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers }, (res) => {
      let raw = '';
      res.on('data', (d) => { raw += d; });
      res.on('end', () => {
        try { resolve(JSON.parse(raw)); } catch (e) { reject(e); }
      });
    });
    req.on('error', reject);
    req.end();
  });
}

function toShortAnswer(text) {
  const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  const parts = cleaned.split(/(?<=[.!?])\s+/).filter(Boolean);
  return parts.slice(0, 5).join(' ');
}

async function answerQuestion(query) {
  const q = String(query || '').trim();
  if (!q) return '';

  try {
    const ddgUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(q)}&format=json&no_redirect=1&no_html=1&skip_disambig=1`;
    const ddg = await httpsGetJson(ddgUrl, { 'User-Agent': 'PIKA/1.0 (Node.js)' });
    const ddgText = ddg?.AbstractText || ddg?.Answer || ddg?.Definition || '';
    const short = toShortAnswer(ddgText);
    if (short) return short;
  } catch {}

  try {
    const openUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(q)}&limit=1&namespace=0&format=json`;
    const osRes = await httpsGetJson(openUrl, { 'User-Agent': 'PIKA/1.0 (Node.js)' });
    const title = Array.isArray(osRes) && osRes[1] && osRes[1][0] ? osRes[1][0] : null;
    if (title) {
      const sumUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`;
      const sum = await httpsGetJson(sumUrl, { 'User-Agent': 'PIKA/1.0 (Node.js)' });
      const short = toShortAnswer(sum?.extract || '');
      if (short) return short;
    }
  } catch {}

  return '';
}

function getInfoText(infoKey) {
  switch (infoKey) {
    case 'time':
      return `The current time is ${new Date().toLocaleTimeString()}.`;
    case 'date':
      return `Today's date is ${new Date().toLocaleDateString()}.`;
    case 'month':
      return `The current month is ${new Date().toLocaleString(undefined, { month: 'long' })}.`;
    case 'system_information':
      return systemInfo();
    default:
      return '';
  }
}

function matchCommandFromFile(text) {
  const t = normalize(text);
  for (const key of commandKeys) {
    if (t.includes(key)) {
      const entry = commandMap[key] || {};
      return { key, entry };
    }
  }
  return null;
}

function extractAfter(text, prefix) {
  const p = normalize(prefix);
  if (!text.startsWith(p)) return null;
  return text.slice(p.length).trim() || null;
}

const APP_MAP = {
  'notepad': 'notepad.exe',
  'explorer': 'explorer.exe',
  'word': 'winword.exe',
  'microsoft word': 'winword.exe',
  'excel': 'excel.exe',
  'microsoft excel': 'excel.exe',
  'powerpoint': 'powerpnt.exe',
  'power point': 'powerpnt.exe',
  'microsoft powerpoint': 'powerpnt.exe',
  'calculator': 'calc.exe',
  'calc': 'calc.exe',
  'paint': 'mspaint.exe',
  'cmd': 'cmd.exe',
  'command prompt': 'cmd.exe',
  'powershell': 'powershell.exe',
  'control panel': 'control.exe',
  'control': 'control.exe',
  'task manager': 'taskmgr.exe',
  'taskmgr': 'chrome.exe',
  'chrome': 'chrome.exe',
  'google chrome': 'chrome.exe'
};

function getAppExe(appName) {
  appName = normalize(appName).replace(/\\.exe$/, '');
  const key = Object.keys(APP_MAP).find(k => appName.includes(k));
  return key ? APP_MAP[key] : `${appName}.exe`;
}

function matchSymptoms(text, db = medicalData.MEDICAL_DB) {
  const t = normalize(text);
  if (!t || t.length < 2) return [];

  const matches = [];
  for (const cond of db) {
    let score = 0;
    const nameLower = String(cond.name || '').toLowerCase();
    if (nameLower && t.includes(nameLower)) score += 6;

    for (const sym of cond.symptoms || []) {
      const s = normalize(sym);
      if (!s) continue;
      if (t.includes(s)) {
        score += 4;
        continue;
      }
      for (const part of s.split(/\s+/).filter(p => p.length > 2)) {
        if (t.includes(part)) score += 2;
      }
    }
    if (score > 0) matches.push({ cond, score });
  }

  return matches
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(m => ({ ...m.cond, matchScore: m.score }));
}

function medicalModeOpenPhrases(t) {
  return (
    t.includes('open medical mode') ||
    t.includes('start medical mode') ||
    t.includes('enable medical mode') ||
    t.includes('activate medical mode') ||
    /\bturn on medical mode\b/.test(t) ||
    /\bmedical mode on\b/.test(t)
  );
}

function medicalModeClosePhrases(t) {
  return (
    t.includes('close medical mode') ||
    t.includes('exit medical mode') ||
    t.includes('stop medical mode') ||
    t.includes('disable medical mode') ||
    /\bturn off medical mode\b/.test(t) ||
    /\bmedical mode off\b/.test(t)
  );
}

function medicalEmergencyHeuristic(text) {
  const t = normalize(text);
  return (
    /\bchest\s+pain\b/.test(t) ||
    /\bheart\s+attack\b/.test(t) ||
    /\b(can'?t|cannot)\s+breathe\b/.test(t) ||
    /\bbreathing\s+difficulty\b/.test(t) ||
    /\bsevere\s+pain\b/.test(t) ||
    /\bstroke\b/.test(t) ||
    /\bunconscious\b/.test(t)
  );
}

function buildMedicalFallback(matches, userText, lang) {
  const emergency =
    (matches && matches.some(m => m.emergency)) || medicalEmergencyHeuristic(userText);

  if (!matches.length) {
    return lang === 'hi'
      ? `मैं आपके वर्णन से कोई स्पष्ट स्थिति नहीं पहचान पाया। कृपया विस्तार से बताएं: दर्द कहाँ है, कितने समय से, बुखार या सांस की तकलीफ है या नहीं। यह चिकित्सा निदान नहीं है। गंभीर लक्षणों पर तुरंत डॉक्टर से संपर्क करें। क्या और कोई लक्षण है?`
      : `I could not confidently match what you said to a known pattern in my reference list. Please describe more: where it hurts, how long it has lasted, and whether you have fever, nausea, or trouble breathing. This is not a diagnosis. For severe or worsening symptoms, seek urgent medical care. What other symptoms do you have?`;
  }

  const top = matches[0];
  const rest = matches.slice(1).map(m => m.name).filter(Boolean);

  if (lang === 'hi') {
    const parts = [
      `आपके लक्षणों के आधार पर, संभावित संबंधित स्थितियाँ: ${matches.map(m => m.name).join(', ')}।`,
      `"${top.name}" के लिए सामान्य लक्षण: ${top.symptoms.join(', ')}।`,
      `संभावित कारण: ${top.causes.join(', ')}।`,
      `आम देखभाल (सामान्य जानकारी): ${top.treatment.join(', ')}।`,
      `सलाह: ${top.advice.join(', ')}।`
    ];
    if (rest.length) parts.push(`अन्य संभावनाएँ: ${rest.join(', ')}।`);
    if (emergency) parts.push('चेतावनी: ये लक्षण गंभीर हो सकते हैं—तुरंत डॉक्टर या आपातकालीन सेवा से संपर्क करें।');
    parts.push('अस्वीकरण: यह केवल शैक्षिक जानकारी है; यह डॉक्टर की जगह नहीं है।');
    parts.push('क्या कोई अन्य लक्षण है?');
    return parts.join(' ');
  }

  const parts = [
    `Based on what you described, possible related conditions include: ${matches.map(m => m.name).join(', ')}.`,
    `For "${top.name}", reference symptoms often include: ${top.symptoms.join(', ')}.`,
    `Possible causes mentioned in general references: ${top.causes.join(', ')}.`,
    `General self-care ideas often discussed (not personal advice): ${top.treatment.join(', ')}.`,
    `Advice: ${top.advice.join(', ')}.`
  ];
  if (rest.length) parts.push(`Other possibilities to consider: ${rest.join(', ')}.`);
  if (emergency) parts.push('Warning: these symptoms can sometimes be serious—please seek urgent in-person medical care or emergency services if you feel very unwell.');
  parts.push('Disclaimer: This is educational information only—not a diagnosis or prescription. Consult a qualified clinician.');
  parts.push('What other symptoms do you have?');
  return parts.join(' ');
}

async function tryGeminiMedical(prompt) {
  const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!key) return null;
  try {
    const genAI = new GoogleGenerativeAI(key);
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
    const result = await model.generateContent(prompt);
    const out = result.response.text();
    return out && String(out).trim() ? String(out).trim() : null;
  } catch (e) {
    console.error('Gemini medical:', e.message || e);
    return null;
  }
}

async function getMedicalResponse(ws, text, lang = 'en') {
  const state = connections.get(ws) || { mode: 'normal', history: [], lang: 'en' };
  const trimmed = String(text || '').trim();

  if (!trimmed) {
    return lang === 'hi'
      ? 'कृपया अपने लक्षण एक-एक करके बताएं—जैसे दर्द, बुखार, खांसी।'
      : 'Please tell me your symptoms—for example pain, fever, cough, or how long this has lasted.';
  }

  const matches = matchSymptoms(trimmed);
  const history = state.history.slice(-5).join('\n');
  const topConditions = matches.map(m => m.name).join(', ');
  const dbContext =
    matches
      .map(
        m =>
          `${m.name}: symptoms ${m.symptoms.join(', ')}; causes ${m.causes.join(', ')}; treatment ${m.treatment.join(', ')}; advice ${m.advice.join(', ')}; emergency: ${m.emergency}`
      )
      .join('\n') || 'No strong database match—give general triage-style guidance only.';

  const emergency =
    matches.some(m => m.emergency) || medicalEmergencyHeuristic(trimmed);

  const prompt =
    `You are a cautious medical information assistant (not a doctor). ` +
    `Reply in ${lang === 'hi' ? 'Hindi' : 'English'}.\n\n` +
    `Previous conversation (last turns):\n${history || '(none)'}\n\n` +
    `User's latest message (symptoms or follow-up):\n${trimmed}\n\n` +
    `Reference entries from a small local symptom list (may be incomplete—do not treat as exhaustive):\n${dbContext}\n\n` +
    `Instructions:\n` +
    `- Summarize what the user likely meant and relate it to the reference conditions when relevant.\n` +
    `- Give short, practical next steps: self-care, when to see a doctor, red flags.\n` +
    `${emergency ? '- PROMINENTLY warn that urgent in-person care may be needed if symptoms are severe.\n' : ''}` +
    `- Ask one focused follow-up question to narrow symptoms.\n` +
    `- End with a clear disclaimer that this is not medical diagnosis or treatment.\n` +
    `Keep the answer under about 180 words.`;

  let response = await tryGeminiMedical(prompt);

  if (!response) {
    response = buildMedicalFallback(matches, trimmed, lang);
  } else if (!/disclaimer|अस्वीकरण/i.test(response)) {
    response +=
      lang === 'hi'
        ? ' अस्वीकरण: यह चिकित्सा निदान या उपचार नहीं है; डॉक्टर से सलाह लें।'
        : ' Disclaimer: This is not a medical diagnosis; consult a qualified clinician.';
  }

  state.history.push(`User: ${trimmed}\nAssistant: ${response}`);
  connections.set(ws, state);

  return response;
}

function parseCommand(text, ws) {
  reloadCommands();

  const t = normalize(text);
  const state = connections.get(ws) || {mode: 'normal', history: [], lang: 'en'};

  // Medical mode toggle
  if (medicalModeOpenPhrases(t)) {
    if (state.mode === 'medical') {
      return {
        type: 'speak',
        text:
          state.lang === 'hi'
            ? 'मेडिकल मोड पहले से चालू है। अपने लक्षण विस्तार से बताएं।'
            : 'Medical mode is already on. Please describe your symptoms in more detail.'
      };
    }
    state.mode = 'medical';
    state.history = [];
    connections.set(ws, state);
    return { type: 'speak', text: 'Medical mode activated. Describe your symptoms.' };
  }
  if (medicalModeClosePhrases(t)) {
    state.mode = 'normal';
    state.history = [];
    connections.set(ws, state);
    return { type: 'speak', text: 'Medical mode closed. Back to normal.' };
  }
  if (t.includes('medical language hindi') || t.includes('hindi medical')) {
    state.lang = 'hi';
    connections.set(ws, state);
    return { type: 'speak', text: 'भाषा हिंदी सेट की गई। अपने लक्षण बताएं।' };
  }
  if (t.includes('medical language english') || t.includes('english medical')) {
    state.lang = 'en';
    connections.set(ws, state);
    return { type: 'speak', text: 'Language set to English. Describe symptoms.' };
  }

  // In medical mode, AI analysis
  if (state.mode === 'medical') {
    return { type: 'medical', text, ws, lang: state.lang };
  }

  // Existing dynamics
  const searchTopic = extractAfter(t, 'search about');
  if (searchTopic) {
    return { type: 'search', topic: searchTopic, response: `Searching for "${searchTopic}" on Google.` };
  }

  const playSong = extractAfter(t, 'play');
  if (playSong) {
    return { type: 'play', song: playSong, response: `Playing "${playSong}" on YouTube.` };
  }

  const closeApp = extractAfter(t, 'close');
  if (closeApp) {
    return { type: 'close', app: closeApp, response: `Closing ${closeApp}.` };
  }

  const hit = matchCommandFromFile(t);

  if (hit) {
    const { key, entry } = hit;

    // Enforce exact identity response requirement.
    if (key === 'who are you') {
      return {
        type: 'speak',
        text: 'Myself PIKA, an AI assistant bot developed by Vineet, a BCA student from Graphic Era Hill University.'
      };
    }

    if (entry.type === 'speak') return { type: 'speak', text: entry.response || '' };
    if (entry.type === 'info') return { type: 'speak', text: getInfoText(entry.info) || '' };
    if (entry.type === 'confirm') return { type: 'confirm', action: entry.action, text: entry.confirmText || 'Are you sure?' };
    if (entry.type === 'action') return { type: 'action', action: entry.action, response: entry.response || 'Done.' };
  }

  return { type: 'question', text };
}

function runAction(action, arg = null) {
  if (process.platform !== 'win32') return;
  switch (action) {
    case 'open_google':
      openURLWin('https://www.google.com');
      break;
    case 'open_chrome_google':
      openChromeWin('https://www.google.com');
      break;
    case 'open_youtube':
      openURLWin('https://www.youtube.com');
      break;
    case 'open_notepad':
      openAppWin('notepad');
      break;
    case 'open_explorer':
      openAppWin('explorer');
      break;
    case 'open_word':
      openAppWin('winword');
      break;
    case 'open_excel':
      openAppWin('excel');
      break;
    case 'open_powerpoint':
      openAppWin('powerpnt');
      break;
    case 'open_calculator':
      openAppWin('calc');
      break;
    case 'open_paint':
      openAppWin('mspaint');
      break;
    case 'open_cmd':
      openAppWin('cmd');
      break;
    case 'open_powershell':
      openAppWin('powershell');
      break;
    case 'open_control_panel':
      openAppWin('control');
      break;
    case 'open_settings':
      exec('start "" ms-settings:');
      break;
    case 'open_task_manager':
      openAppWin('taskmgr');
      break;
    case 'search':
      if (arg) openChromeWin(`https://www.google.com/search?q=${encodeURIComponent(arg)}`);
      break;
    case 'play':
      if (arg) openChromeWin(`https://www.youtube.com/results?search_query=${encodeURIComponent(arg)}`);
      break;
    case 'close':
      if (arg) {
        const exe = getAppExe(arg);
        const cmd = `taskkill /IM "${exe}" /F`;
        exec(cmd, (err) => {
          if (err) {
            console.error('Close failed:', cmd, err);
          }
        });
      }
      break;
    case 'take_screenshot':
      // handled in message handler for async result
      break;
    case 'show_last_screenshot':
      // handled in message handler
      break;
    case 'delete_screenshot':
      deleteScreenshotWin();
      break;
    case 'shutdown':
      exec('shutdown /s /t 1');
      break;
    case 'restart':
      exec('shutdown /r /t 1');
      break;
    case 'lock':
      exec('rundll32.exe user32.dll,LockWorkStation');
      break;
    default:
      break;
  }
}

wss.on('connection', (ws) => {
  ws.on('message', async (raw) => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }

    if (msg.type === 'command') {
      const parsed = parseCommand(msg.text, ws);

      if (parsed.type === 'action') {
        if (parsed.action === 'take_screenshot') {
          const result = await takeScreenshotWin();
          ws.send(JSON.stringify({ type: 'speak', text: result.ok ? (parsed.response || 'Screenshot taken.') : 'I could not take a screenshot.' }));
          return;
        }
        if (parsed.action === 'show_last_screenshot') {
          const ok = showLastScreenshotWin();
          ws.send(JSON.stringify({ type: 'speak', text: ok ? (parsed.response || 'Showing the last screenshot.') : 'No screenshot found yet.' }));
          return;
        }
        if (parsed.action === 'delete_screenshot') {
          const result = deleteScreenshotWin();
          const msgText = result.ok ? (parsed.response || 'Screenshot deleted.') : `Delete failed: ${result.reason || 'Unknown error'}`;
          ws.send(JSON.stringify({ type: 'speak', text: msgText }));
          return;
        }
        runAction(parsed.action);
        ws.send(JSON.stringify({ type: 'speak', text: parsed.response || 'Done.' }));
        return;
      }

      if (['search', 'play', 'close'].includes(parsed.type)) {
        runAction(parsed.type, parsed[parsed.type === 'search' ? 'topic' : parsed.type === 'play' ? 'song' : 'app']);
        ws.send(JSON.stringify({ type: 'speak', text: parsed.response }));
        return;
      }

      if (parsed.type === 'medical') {
        const response = await getMedicalResponse(ws, parsed.text, parsed.lang);
        ws.send(JSON.stringify({ type: 'speak', text: response }));
        return;
      }

      if (parsed.type === 'confirm') {
        ws.send(JSON.stringify({ type: 'confirm', action: parsed.action, text: parsed.text }));
        return;
      }

      if (parsed.type === 'question') {
        const answer = await answerQuestion(parsed.text);
        if (answer) ws.send(JSON.stringify({ type: 'speak', text: answer }));
        else ws.send(JSON.stringify({ type: 'speak', text: 'I found some information online, but no direct answer.' }));
        return;
      }

      ws.send(JSON.stringify({ type: 'speak', text: parsed.text || "I'm here." }));
      return;
    }

    if (msg.type === 'confirm_execute') {
      runAction(msg.action);
      ws.send(JSON.stringify({ type: 'speak', text: 'Confirmed. Executing now.' }));
      return;
    }
  });
});

function listenOnPort(port) {
  server.listen(port, 'localhost', () => {
    console.log(`PIKA server running at http://localhost:${port}`);
    console.log(`WebSocket on ws://localhost:${port}`);
  });
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE' && port < 8004) {
      console.log(`Port ${port} in use, trying ${port + 1}...`);
      server.close(() => listenOnPort(port + 1));
    } else {
      console.error('Failed to start server:', err.message);
      process.exit(1);
    }
  });
}

listenOnPort(PORT);

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('Shutting down gracefully...');
  server.close((err) => {
    if (err) {
      console.error('Error closing server:', err);
      process.exit(1);
    }
    console.log('Server closed.');
    process.exit(0);
  });
});
