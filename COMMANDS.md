# PIKA – Supported Voice Commands (Windows)

**New activation flow**: Say wake words ONCE to activate, then any command works without reactivation. Say **off** to deactivate.

Wake words:
- **hello pika**
- **hi pika**

---

## Identity
- **who are you**
  - Responds exactly:  
    `Myself PIKA, an AI assistant bot developed by Vineet, a BCA student from Graphic Era Hill University.`

---

## Browser / Web
- **open google**
  - Opens `https://www.google.com` in your default browser
- **open google chrome**
  - Opens Google in **Google Chrome** (if installed)
- **open youtube**
  - Opens `https://www.youtube.com` in your default browser

---

## 🔍 **Dynamic Search** (NEW)
- **search about [topic]**
  - Opens Google Chrome search for the topic (e.g. \"search about artificial intelligence\" → google.com/search?q=artificial+intelligence)

---

## 🎵 **Dynamic Play Song** (NEW)
- **play [song name]**
  - Opens YouTube search results in Chrome (e.g. \"play hotel california\" → youtube.com/results?search_query=hotel+california)

---

## ❌ **Dynamic Close Apps** (NEW)
- **close [app]**
  - Force-closes running app (e.g. \"close notepad\", \"close chrome\", \"close calculator\")
  - Supports: notepad/calc/paint/cmd/powershell/chrome/word/excel/powerpoint/explorer/task manager/control panel (and more).

---

## Commands file (editable)
PIKA now loads commands from:
- `commands.json`

You can add more commands there (phrase → action/response) without editing code.

---

## Windows Apps (Open)
- **open notepad**
- **open file explorer** / **open explorer**
- **open ms word** / **open microsoft word** / **open word**
  - Opens Microsoft Word (requires Office installed)
- **open excel** / **open microsoft excel**
  - Opens Microsoft Excel (requires Office installed)
- **open powerpoint** / **open power point**
  - Opens Microsoft PowerPoint (requires Office installed)
- **open calculator** / **open calc**
- **open paint**
- **open cmd** / **open command prompt**
- **open powershell**
- **open control panel**
- **open settings**
- **open task manager**

---

## Screenshots\n- **take screenshot** / **take screen shot**\n  - Saves PNG to `screenshots/`, tracks as last screenshot\n- **show last screenshot** / **show screenshot**\n  - Opens the latest screenshot in default viewer\n- **delete screenshot** / **delete last screenshot** / **remove screenshot**\n  - Deletes the last taken screenshot file and clears tracking\n\n---

## Time / Date
- **what time is it**
- **what is today’s date**
- **what month is it**
- (Short forms also work) **time**, **date**, **month**

---

## System Information
- **system information**
  - Speaks OS + CPU cores + RAM used/total

---

## Power / Safety (requires confirmation)
- **shutdown**
- **restart**
- **lock**
  - PIKA will ask for confirmation before executing

---

## 🏥 **Medical Mode** (Remade - Full Voice Health Assistant)
- **open medical mode** → Turns into Medical AI (green theme)
- **Describe symptoms** → Analyzes 60+ conditions DB: issue, symptoms, causes, treatment, advice, emergency.
- **Response format**: "Based on symptoms, you may have [Issue]. Symptoms: [...]. Causes: [...]. Treatment: [...]. Advice: [...]. [EMERGENCY if needed]. Disclaimer. Follow-up Q."
- **medical language hindi** / **english** → Toggle.
- **close medical mode** → Back to normal.
- **Conversational**: Memory, follow-ups, multi-symptom.
- **Emergency**: Chest pain/Asthma/child fever → Urgent call 108 warning.

**Examples**:
- "open medical mode" "fever chills" → Fever diagnosis.
- "chest pain" → EMERGENCY alert.


## General Questions (Web Answering)
If not command/medical, uses DDG/Wiki.


