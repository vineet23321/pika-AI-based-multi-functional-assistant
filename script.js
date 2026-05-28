(async () => {
  const statusText = document.getElementById('statusText');
  const micBtn = document.getElementById('micBtn');
  const micBtnText = document.getElementById('micBtnText');
  const character = document.getElementById('character');
  const logs = document.getElementById('logs');
  const clearLogsBtn = document.getElementById('clearLogsBtn');
  const stopSpeakBtn = document.getElementById('stopSpeakBtn');
  const camera = document.getElementById('camera');
  const cameraStatus = document.getElementById('cameraStatus');
  const langBadge = document.getElementById('langBadge');

  const WAKE_WORDS = ['hello pika', 'hi pika'];
  let FRIEND_PATTERNS = { en: {}, hi: {} };

  // Force English on every fresh page load
  localStorage.setItem('pika_lang', 'en');
  localStorage.removeItem('pika_med_lang');

  (async () => {
    try {
      const res = await fetch('data/friend_chat.json');
      if (res.ok) {
        const data = await res.json();
        FRIEND_PATTERNS = data.patterns || { en: {}, hi: {} };
      }
    } catch (e) { console.error('Failed to load friend chat data', e); }
  })();
  const VISUAL_PHRASES = ['what is this', "what's this", 'what is in my hand', 'tell me about this object'];
  const REGISTER_FACE_PHRASES = ['register face', 'register my face', 'add face', 'new face'];

  let ws = null;
  let wsReady = false;

  let recog = null;
  let recogRunning = false;
  let recogRestartTimer = null;
  let micEnabled = false;

  let stage = 'idle'; // idle | activated
  let isSpeaking = false;

  let cocoModel = null;
  let modelLoading = false;

  function setStatus(text) {
    statusText.textContent = text;
  }

  function setCharacter(mode) {
    character.classList.remove('idle', 'listening', 'speaking', 'activated', 'medical', 'friend');
    character.classList.add(mode);
  }

  function logLine(message, meta = '') {
    const p = document.createElement('p');
    p.className = 'log-item';
    const ts = new Date().toLocaleTimeString();
    p.textContent = `[${ts}] ${message}${meta ? ' — ' + meta : ''}`;
    logs.appendChild(p);
    logs.scrollTop = logs.scrollHeight;
  }

  clearLogsBtn.addEventListener('click', () => { logs.innerHTML = ''; });

  stopSpeakBtn.addEventListener('click', () => {
    speechSynthesis.cancel();
    isSpeaking = false;
    updateUIAfterSpeak();
    logLine('User', 'Stopped speaking');
  });

  function connectWS() {
    const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`;
    ws = new WebSocket(url);
    wsReady = false;

    ws.onopen = () => {
      wsReady = true;
      logLine('WebSocket connected', url);
    };
    ws.onclose = () => {
      wsReady = false;
      logLine('WebSocket disconnected');
      // Reconnect quietly
      setTimeout(connectWS, 1200);
    };
    ws.onerror = () => {
      wsReady = false;
    };
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'speak') {
          speak(msg.text);
          // Sync client stage from server wording (activation / close)
          const t = String(msg.text || '').toLowerCase();
          if (t.includes('medical mode activated')) {
            stage = 'medical';
            setStatus('Medical AI - Listening');
            setCharacter('medical');
            logLine('State', 'Medical Mode');
            window.dispatchEvent(new CustomEvent('pika:medical', { detail: { on: true } }));
          } else if (t.includes('medical mode closed') || t.includes('back to normal')) {
            stage = 'activated';
            setStatus('Activated - Listening');
            setCharacter('listening');
            logLine('State', 'Normal Mode');
            window.dispatchEvent(new CustomEvent('pika:medical', { detail: { on: false } }));
          }
        } else if (msg.type === 'confirm') {
          // Speak + explicit confirmation
          speak(msg.text, () => {
            const ok = confirm(msg.text);
            if (ok) {
              ws.send(JSON.stringify({ type: 'confirm_execute', action: msg.action }));
            } else {
              speak('Cancelled.');
            }
          });
        } else if (msg.type === 'deactivate') {
          stage = 'idle';
          setStatus('Idle');
          setCharacter('idle');
          logLine('State', 'Deactivated');
          speak('Pika deactivated.');
        } else if (msg.type === 'image_start') {
          openImageGeneratorModal();
          showImageLoading(msg.prompt);
          logLine('Image Gen', `Starting: ${msg.prompt}`);
        } else if (msg.type === 'image_ready') {
          showImageResult(msg.url, msg.prompt);
          logLine('Image Gen', 'Image ready');
        } else if (msg.type === 'image_error') {
          showImageError();
          logLine('Image Gen', `Error: ${msg.error || 'Unknown'}`);
        } else if (msg.type === 'face_command') {
          if (msg.cmd === 'recognize') {
            if (typeof window.autoFaceScan === 'function') {
              window.autoFaceScan((user) => {
                if (user) speak('Face recognized: ' + user.name);
                else speak('No face recognized.');
              });
            } else {
              speak('Face system not ready.');
            }
          } else if (msg.cmd === 'register') {
            speak('Please open Health Hub, go to Face tab, and click Register.');
          } else if (msg.cmd === 'show_data') {
            if (window.currentUser) {
              const data = JSON.stringify(window.currentUser.data || window.currentUser.userData || {}, null, 2);
              speak('Your data: ' + data.substring(0, 200));
            } else {
              speak('No face data saved. Say scan face to register.');
            }
          }
        }
      } catch {}
    };
  }

  connectWS();

  window.addEventListener('pika:lang', () => {
    updateLangBadge();
    if (!micEnabled) return;
    if (recog) {
      try {
        recog.stop();
      } catch {}
      recog.lang = getVoiceLang();
    }
    recogRunning = false;
    setTimeout(() => safeStartRecognition(), 400);
  });

  function getVoiceLang() {
    const l = localStorage.getItem('pika_lang') || localStorage.getItem('pika_med_lang') || 'en';
    if (l === 'hi') return 'hi-IN';
    if (l === 'pa') return 'pa-IN';
    if (l === 'bn') return 'bn-IN';
    return 'en-US';
  }

  function getCurrentLang() {
    return localStorage.getItem('pika_lang') || localStorage.getItem('pika_med_lang') || 'en';
  }

  function updateLangBadge() {
    if (!langBadge) return;
    const l = getCurrentLang();
    langBadge.textContent = l.toUpperCase();
    langBadge.className = 'lang-badge lang-' + l;
  }

  updateLangBadge();

  function speak(text, onEnd) {
    const t = String(text || '').trim();
    if (!t) {
      if (onEnd) onEnd();
      return;
    }

    // Stop recognition while speaking (prevents self-capture), then resume.
    isSpeaking = true;
    safeStopRecognition();
    setStatus('Speaking');
    setCharacter('speaking');
    logLine('PIKA', t.replace(/\s+/g, ' '));

    const u = new SpeechSynthesisUtterance(t);
    u.lang = getVoiceLang();
    u.rate = 1.0;
    u.pitch = 1.0;
    u.onend = () => {
      isSpeaking = false;
      updateUIAfterSpeak();
      if (onEnd) onEnd();
    };
    u.onerror = () => {
      isSpeaking = false;
      updateUIAfterSpeak();
    };
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }

  function updateUIAfterSpeak() {
    if (stage === 'idle') {
      setStatus('Idle');
      setCharacter('idle');
    } else if (stage === 'medical') {
      setStatus('Medical AI - Listening');
      setCharacter('medical');
    } else if (stage === 'friend') {
      setStatus('Friend Mode - Listening');
      setCharacter('friend');
    } else {
      setStatus('Activated - Listening');
      setCharacter('listening');
    }
    // Resume mic listening
    if (micEnabled) safeStartRecognition();
  }

  function createRecognition() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return null;
    const r = new SR();
    r.continuous = true;
    r.interimResults = false;
    r.lang = getVoiceLang();
    return r;
  }

  function safeStartRecognition() {
    if (!recog || recogRunning) return;
    clearTimeout(recogRestartTimer);
    try {
      recog.start();
      recogRunning = true;
    } catch {
      // Avoid InvalidStateError loops
      recogRestartTimer = setTimeout(() => {
        recogRunning = false;
        safeStartRecognition();
      }, 600);
    }
  }

  function safeStopRecognition() {
    if (!recog || !recogRunning) return;
    try { recog.stop(); } catch {}
    recogRunning = false;
  }

  function containsWake(text) {
    return WAKE_WORDS.some(w => text.includes(w));
  }

  function containsOff(text) {
    return text.includes('off');
  }

  function isVisualQuestion(text) {
    return VISUAL_PHRASES.some(p => text.includes(p));
  }

  function isRegisterFaceCommand(text) {
    return REGISTER_FACE_PHRASES.some(p => text.includes(p));
  }

  // ============ AI FRIEND CONVERSATION ============
  function getFriendCategory(text, lang) {
    const patterns = FRIEND_PATTERNS[lang] || {};
    for (const [category, phrases] of Object.entries(patterns)) {
      for (const phrase of phrases) {
        if (text.includes(phrase.toLowerCase())) return category;
      }
    }
    return null;
  }

  function isLanguageSwitchCommand(text) {
    const t = text.toLowerCase();
    const hiPatterns = [
      'change language to hindi', 'speak in hindi', 'switch to hindi',
      'hindi mein baat karo', 'hindi mein bolo', 'hindi bolo', 'hindi mein'
    ];
    const enPatterns = [
      'change language to english', 'speak in english', 'switch to english',
      'english mein baat karo', 'english bolo', 'english mein'
    ];
    if (hiPatterns.some(p => t.includes(p))) return 'hi';
    if (enPatterns.some(p => t.includes(p))) return 'en';
    return null;
  }

  function handleLanguageSwitch(targetLang) {
    const current = getCurrentLang();
    if (current === targetLang) {
      const msg = targetLang === 'hi' ? 'भाषा पहले से ही हिंदी में है।' : 'Language is already set to English.';
      speak(msg);
      return;
    }
    localStorage.setItem('pika_lang', targetLang);
    updateLangBadge();
    if (recog) {
      try { recog.stop(); } catch {}
      recog.lang = getVoiceLang();
    }
    recogRunning = false;
    const confirmMsg = targetLang === 'hi'
      ? 'भाषा हिंदी में बदल दी गई है। अब मैं हिंदी में बात करूँगा।'
      : 'Language switched to English. I will now speak in English.';
    speak(confirmMsg, () => {
      if (micEnabled) safeStartRecognition();
    });
    logLine('Language', targetLang === 'hi' ? 'Switched to Hindi' : 'Switched to English');
  }

  function handleFriendChat(text) {
    const currentLang = getCurrentLang();
    const category = getFriendCategory(text, currentLang) || getFriendCategory(text, 'en');

    // If already in friend mode, stay there even if local patterns don't match.
    // Let the backend do full pattern + emotion detection.
    if (!category && stage !== 'friend') return false;

    if (stage !== 'friend') {
      stage = 'friend';
      setStatus('Friend Mode - Listening');
      setCharacter('friend');
      logLine('State', 'Friend Mode');
    }

    setStatus('Executing command');
    sendToBackend(text);
    return true;
  }

  // ============ FACE REGISTRATION MODAL ============
  let regFaceDescriptor = null;
  let regFaceImage = null;
  let regVideoStream = null;

  async function loadFaceApiModels() {
    if (window.faceApiModelsLoaded) return;
    try {
      const base = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.12/model/';
      await faceapi.nets.tinyFaceDetector.loadFromUri(base);
      await faceapi.nets.faceLandmark68Net.loadFromUri(base);
      await faceapi.nets.faceRecognitionNet.loadFromUri(base);
      await faceapi.nets.faceExpressionNet.loadFromUri(base);
      window.faceApiModelsLoaded = true;
    } catch (e) { console.error('Face model load failed', e); }
  }

  async function openFaceRegisterModal() {
    await loadFaceApiModels();
    const modal = document.getElementById('faceRegisterModal');
    const video = document.getElementById('regVideo');
    const status = document.getElementById('regStatus');
    if (!modal || !video) return;

    modal.removeAttribute('hidden');
    status.textContent = 'Starting camera...';
    status.style.color = '';
    regFaceDescriptor = null;
    regFaceImage = null;

    // Ensure video plays
    video.autoplay = true;
    video.playsinline = true;
    video.muted = true;

    // Use existing camera stream (clone it so both can use it)
    if (camera.srcObject) {
      try {
        video.srcObject = camera.srcObject.clone();
        await video.play();
      } catch {
        video.srcObject = camera.srcObject;
      }
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240 } });
        regVideoStream = stream;
        video.srcObject = stream;
        await video.play();
      } catch {
        status.textContent = 'Camera access denied';
        status.style.color = '#ef4444';
        return;
      }
    }

    status.textContent = 'Scanning face... Look at the camera';

    // Wait for video frames to be available, then detect face
    let attempts = 0;
    const scanInterval = setInterval(async () => {
      attempts++;
      if (attempts > 20 || !document.getElementById('faceRegisterModal')?.hasAttribute('hidden') === false) {
        // Modal still open
      }
      if (document.getElementById('faceRegisterModal')?.hasAttribute('hidden')) {
        clearInterval(scanInterval);
        return;
      }

      if (video.videoWidth === 0 || video.videoHeight === 0) {
        if (attempts > 15) {
          clearInterval(scanInterval);
          status.textContent = 'Camera not ready. Please try again.';
          status.style.color = '#ef4444';
        }
        return;
      }

      try {
        const detection = await faceapi.detectSingleFace(video, new faceapi.TinyFaceDetectorOptions()).withFaceLandmarks().withFaceDescriptor();
        if (detection && detection.descriptor) {
          clearInterval(scanInterval);
          regFaceDescriptor = Array.from(detection.descriptor);
          // Capture image
          const canvas = document.getElementById('regCanvas');
          if (canvas) {
            canvas.width = video.videoWidth || 280;
            canvas.height = video.videoHeight || 210;
            canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
            regFaceImage = canvas.toDataURL('image/jpeg', 0.7);
          }
          status.textContent = 'Face captured! Fill your details below.';
          status.style.color = '#34d399';
          speak('Face captured. Please enter your name, age and blood group, then click save.');
        } else if (attempts > 20) {
          clearInterval(scanInterval);
          status.textContent = 'No face detected. Please look at the camera and try again.';
          status.style.color = '#ef4444';
          speak('No face detected. Please look at the camera and say register face again.');
        }
      } catch (e) {
        if (attempts > 20) {
          clearInterval(scanInterval);
          status.textContent = 'Face detection error. Please try again.';
          speak('Face detection failed. Please try again.');
        }
      }
    }, 300);
  }

  function closeFaceRegisterModal() {
    const modal = document.getElementById('faceRegisterModal');
    if (modal) modal.setAttribute('hidden', '');
    regFaceDescriptor = null;
    regFaceImage = null;
    // Clear inputs
    document.getElementById('regName').value = '';
    document.getElementById('regAge').value = '';
    document.getElementById('regStatus').textContent = 'Look at the camera...';
    document.getElementById('regStatus').style.color = '';
  }

  function saveFaceRegistration() {
    const name = document.getElementById('regName').value.trim() || 'Unknown';
    const age = document.getElementById('regAge').value.trim();
    const blood = document.getElementById('regBlood').value;

    if (!regFaceDescriptor) {
      speak('No face captured. Please try again.');
      return;
    }

    const users = JSON.parse(localStorage.getItem('hh_face_users') || '[]');
    const user = {
      name: name,
      descriptor: regFaceDescriptor,
      age: age,
      bloodGroup: blood,
      image: regFaceImage,
      ts: Date.now()
    };
    users.push(user);
    localStorage.setItem('hh_face_users', JSON.stringify(users));
    window.currentUser = user;

    logLine('Face registered', name);
    speak(`Face registered for ${name}. You can now say hello pika to activate me.`);
    closeFaceRegisterModal();
  }

  document.getElementById('regSaveBtn').addEventListener('click', saveFaceRegistration);
  document.getElementById('regCancelBtn').addEventListener('click', closeFaceRegisterModal);

  async function ensureCameraReady(timeoutMs = 3000) {
    if (camera.videoWidth > 0 && camera.videoHeight > 0) return true;
    const start = Date.now();
    return await new Promise(resolve => {
      const done = (ok) => {
        cleanup();
        resolve(ok);
      };
      const onReady = () => {
        if (camera.videoWidth > 0 && camera.videoHeight > 0) done(true);
      };
      const tick = () => {
        if (camera.videoWidth > 0 && camera.videoHeight > 0) return done(true);
        if (Date.now() - start >= timeoutMs) return done(false);
        setTimeout(tick, 120);
      };
      const cleanup = () => {
        camera.removeEventListener('loadedmetadata', onReady);
        camera.removeEventListener('canplay', onReady);
        camera.removeEventListener('playing', onReady);
      };
      camera.addEventListener('loadedmetadata', onReady, { once: true });
      camera.addEventListener('canplay', onReady, { once: true });
      camera.addEventListener('playing', onReady, { once: true });
      try { camera.play(); } catch {}
      tick();
    });
  }

  async function startCamera(retryCount = 0) {
    cameraStatus.textContent = retryCount > 0 ? `Starting... (retry ${retryCount})` : 'Starting…';
    cameraStatus.className = 'pill';
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      camera.srcObject = stream;
      await camera.play();
      const ok = await ensureCameraReady(5000);
      if (ok) {
        cameraStatus.textContent = 'Online';
        cameraStatus.className = 'pill ok';
        logLine('Camera', 'Ready');
      } else {
        cameraStatus.textContent = 'No video';
        cameraStatus.className = 'pill bad';
        logLine('Camera', 'Stream but no frames');
      }
    } catch (e) {
      cameraStatus.textContent = `Permission denied`;
      cameraStatus.className = 'pill bad';
      logLine('Camera error', e.name + ': ' + e.message);
      if (retryCount < 2 && e.name === 'NotAllowedError') {
        setTimeout(() => startCamera(retryCount + 1), 2000);
      }
    }
  }

  async function loadCoco() {
    if (cocoModel || modelLoading) return cocoModel;
    modelLoading = true;
    try {
      cocoModel = await cocoSsd.load();
      logLine('COCO-SSD', 'Model loaded');
      return cocoModel;
    } finally {
      modelLoading = false;
    }
  }

  function describeObject(cls) {
    const c = String(cls || '').toLowerCase();
    const kb = [
      { k: ['cell phone', 'mobile phone'], name: 'a mobile phone', use: 'calling, messaging, and apps' },
      { k: ['bottle'], name: 'a bottle', use: 'carrying water or other liquids' },
      { k: ['book'], name: 'a book', use: 'reading and learning' },
      { k: ['laptop'], name: 'a book', use: 'work, study, and browsing' },
      { k: ['keyboard'], name: 'a keyboard', use: 'typing and controlling a computer' },
      { k: ['mouse'], name: 'a mouse', use: 'pointing and clicking on a computer' },
      { k: ['cup', 'mug'], name: 'a cup', use: 'drinking beverages' },
      { k: ['person'], name: 'a person', use: '—' }
    ];
    const hit = kb.find(x => x.k.some(s => c.includes(s)));
    const name = hit?.name || cls || 'an object';
    const use = hit?.use || 'everyday use';
    const facts = [
      'If you hold it closer to the camera and keep it steady, I can be more accurate.',
      'Good lighting improves recognition a lot.'
    ];
    return [
      `This looks like ${name}.`,
      `It is commonly used for ${use}.`,
      facts[0],
      facts[1]
    ].join(' ');
  }

  async function detectFromCamera() {
    const camOk = await ensureCameraReady(3000);
    if (!camOk) {
      const reason = camera.srcObject ? 'The camera is still initializing. Try again in a moment.' : 'Camera permission was not granted.';
      speak(reason);
      return;
    }
    const m = await loadCoco();
    if (!m) {
      speak('Object recognition model failed to load.');
      return;
    }

    setStatus('Executing command');
    setCharacter('listening');

    try {
      const preds = await m.detect(camera);
      const best = preds && preds.length ? preds[0] : null;
      if (!best) {
        speak('I could not identify the object clearly. Please try again with better lighting.');
        return;
      }
      logLine('Detected', `${best.class} (${Math.round(best.score * 100)}%)`);
      speak(describeObject(best.class));
    } catch (e) {
      speak('I had trouble analyzing the camera frame.');
      logLine('Detection error', e?.message || String(e));
    }
  }

  function sendToBackend(text) {
    if (!wsReady || !ws) {
      speak('Backend is not connected yet.');
      return;
    }
    ws.send(JSON.stringify({ type: 'command', text }));
  }

  function isEmergencyPhrase(t) {
    return (
      /\bchest pain\b/.test(t) ||
      /\bheart attack\b/.test(t) ||
      /\bstroke\b/.test(t) ||
      /\b(can'?t|cannot)\s+breathe\b/.test(t) ||
      /\bbreathing\s+difficulty\b/.test(t) ||
      /\bsevere\s+bleed/.test(t) ||
      /\bunconscious\b/.test(t) ||
      /\bsevere\s+pain\b/.test(t)
    );
  }

  function handleCommandText(text) {
    const t = String(text || '').toLowerCase().replace(/\s+/g, ' ').trim();
    if (!t) return;

    if ((stage === 'medical' || stage === 'activated' || stage === 'friend') && isEmergencyPhrase(t)) {
      window.dispatchEvent(new CustomEvent('pika:emergency', { detail: { text: t } }));
    }

    if (containsOff(t)) {
      // Special client-side off handling before backend
      stage = 'idle';
      setStatus('Idle');
      setCharacter('idle');
      logLine('State', 'Deactivated by user');
      speak('Pika deactivated.');
      return;
    }

    // Language switch detection (highest priority after off)
    const langSwitch = isLanguageSwitchCommand(t);
    if (langSwitch) {
      handleLanguageSwitch(langSwitch);
      return;
    }

    // Friend chat detection
    if (stage !== 'medical' && handleFriendChat(t)) {
      return;
    }

    if (stage !== 'medical' && isVisualQuestion(t)) {
      detectFromCamera();
      return;
    }

    if (isRegisterFaceCommand(t)) {
      speak('Registering face. Please look at the camera.');
      openFaceRegisterModal();
      return;
    }

    setStatus('Executing command');
    sendToBackend(text);
  }

  function startMic() {
    if (micEnabled) return;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      speak('Speech recognition is not supported in this browser.');
      return;
    }

    recog = createRecognition();
    if (!recog) {
      speak('Speech recognition is not available.');
      return;
    }

    micEnabled = true;
    micBtnText.textContent = 'Stop';
    logLine('Mic', 'Enabled');
    updateUIAfterSpeak(); // Initial UI

    recog.onresult = (ev) => {
      if (isSpeaking) return;
      const last = ev.results[ev.results.length - 1];
      const transcript = last && last[0] ? String(last[0].transcript || '') : '';
      const text = transcript.toLowerCase().replace(/\s+/g, ' ').trim();
      if (!text) return;
      logLine('Heard', text);

      if (stage === 'idle') {
        if (containsWake(text)) {
          stage = 'activated';
          logLine('State', 'Activated');
          setStatus('Activated - Listening');
          setCharacter('listening');
          speak('Activated. You can now give commands anytime. Say off to deactivate.', () => {
            // Stay activated after speak
          });
        }
        return;
      }

      if (stage === 'medical' || stage === 'activated' || stage === 'friend') {
        handleCommandText(text);
        // Stay in mode
      }
    };

    recog.onerror = (ev) => {
      recogRunning = false;
      if (!micEnabled) return;
      const err = ev?.error || 'speech error';
      logLine('Mic error', err);
      speak('Microphone error. I will try to restart listening.');
      clearTimeout(recogRestartTimer);
      recogRestartTimer = setTimeout(() => safeStartRecognition(), 800);
    };

    recog.onend = () => {
      recogRunning = false;
      if (!micEnabled) return;
      clearTimeout(recogRestartTimer);
      recogRestartTimer = setTimeout(() => safeStartRecognition(), 700);
    };

    safeStartRecognition();
  }

  function stopMic() {
    micEnabled = false;
    micBtnText.textContent = 'Start';
    stage = 'idle';
    setStatus('Idle');
    setCharacter('idle');
    logLine('Mic', 'Disabled');
    clearTimeout(recogRestartTimer);
    safeStopRecognition();
    recog = null;
  }

  micBtn.disabled = !('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);
  if (micBtn.disabled) {
    micBtnText.textContent = 'Speech not supported';
    logLine('SpeechRec', 'Not supported in this browser');
  }
  micBtn.addEventListener('click', () => {
    if (micEnabled) stopMic();
    else startMic();
  });

  // Initialize camera on start (automatic)
  // Auto face scan after camera and WS ready
  let startupScanDone = false;
  function checkStartupReady() {
    if (wsReady && camera.videoWidth > 0 && !startupScanDone) {
      startupScanDone = true;
      logLine('Startup', 'Camera + WS ready - scanning face...');
      setTimeout(() => {
        if (typeof window.autoFaceScan === 'function') {
          window.autoFaceScan((user) => {
            if (user) {
              logLine('Face match', `Welcome back ${user.name}`);
              setStatus('Welcome back ' + user.name);
              speak('Hello master ' + user.name);
            }
          });
        } else {
          logLine('Auto scan', 'face module not ready, skipping');
        }
      }, 2000); // Allow face models load
    }
  }


  // Poll startup ready
  setInterval(checkStartupReady, 1000);

  startCamera();
  // Model lazy-loaded on demand



  function openMedicalHub() {
    const hub = document.getElementById('medicalHub');
    hub.removeAttribute('hidden');
    hub.removeAttribute('inert');
    // Also scan face when opening Medical Hub
    setTimeout(() => {
      if (typeof window.autoFaceScan === 'function') {
        window.autoFaceScan((user) => {
          logLine('Medical Hub', user ? `Master ${user.name}` : 'No face match');
        });
      }
    }, 1000);
  }

  function closeMedicalHub() {
    const hub = document.getElementById('medicalHub');
    hub.setAttribute('hidden', '');
    hub.setAttribute('inert', '');
  }

  document.addEventListener('DOMContentLoaded', () => {
    const btn = document.getElementById('btnMedicalHub');
    if (btn) {
      btn.addEventListener('click', openMedicalHub);
    }
    const closeBtn = document.getElementById('medHubClose');
    if (closeBtn) {
      closeBtn.addEventListener('click', closeMedicalHub);
    }
  });


  // Health Hub button: hidden by default, shown only when medical mode is active
  const btnMedicalHub = document.getElementById('btnMedicalHub');
  if (btnMedicalHub) btnMedicalHub.style.display = 'none';

  window.addEventListener('pika:medical', (ev) => {
    if (!btnMedicalHub) return;
    if (ev.detail && ev.detail.on) {
      btnMedicalHub.style.display = 'flex';
    } else {
      btnMedicalHub.style.display = 'none';
    }
  });

  // ============ AI IMAGE GENERATOR UI ============
  const imgGenModal = document.getElementById('imageGeneratorModal');
  const imgGenLoading = document.getElementById('imgGenLoading');
  const imgGenResult = document.getElementById('imgGenResult');
  const imgGenError = document.getElementById('imgGenError');
  const imgGenHint = document.getElementById('imgGenHint');
  const imgGenImage = document.getElementById('imgGenImage');
  const imgGenPrompt = document.getElementById('imgGenPrompt');
  const imgGenLoadingText = document.getElementById('imgGenLoadingText');

  let lastImageUrl = '';
  let lastImagePrompt = '';

  function openImageGeneratorModal() {
    if (!imgGenModal) return;
    imgGenModal.removeAttribute('hidden');
    imgGenModal.style.display = 'flex';
  }

  function closeImageGeneratorModal() {
    if (!imgGenModal) return;
    imgGenModal.setAttribute('hidden', '');
    imgGenModal.style.display = 'none';
    // Reset state
    if (imgGenLoading) imgGenLoading.setAttribute('hidden', '');
    if (imgGenResult) imgGenResult.setAttribute('hidden', '');
    if (imgGenError) imgGenError.setAttribute('hidden', '');
    if (imgGenHint) imgGenHint.removeAttribute('hidden');
  }

  function showImageLoading(prompt) {
    if (imgGenLoading) imgGenLoading.removeAttribute('hidden');
    if (imgGenResult) imgGenResult.setAttribute('hidden', '');
    if (imgGenError) imgGenError.setAttribute('hidden', '');
    if (imgGenHint) imgGenHint.setAttribute('hidden', '');
    if (imgGenLoadingText) imgGenLoadingText.textContent = `Generating image of "${prompt}"...`;
  }

  function showImageResult(url, prompt) {
    if (imgGenLoading) imgGenLoading.setAttribute('hidden', '');
    if (imgGenResult) imgGenResult.removeAttribute('hidden');
    if (imgGenError) imgGenError.setAttribute('hidden', '');
    if (imgGenHint) imgGenHint.setAttribute('hidden', '');
    if (imgGenImage) imgGenImage.src = url;
    if (imgGenPrompt) imgGenPrompt.textContent = `Prompt: "${prompt}"`;
    lastImageUrl = url;
    lastImagePrompt = prompt;
  }

  function showImageError() {
    if (imgGenLoading) imgGenLoading.setAttribute('hidden', '');
    if (imgGenResult) imgGenResult.setAttribute('hidden', '');
    if (imgGenError) imgGenError.removeAttribute('hidden');
    if (imgGenHint) imgGenHint.setAttribute('hidden', '');
  }

  document.addEventListener('DOMContentLoaded', () => {
    const closeBtn = document.getElementById('imgGenClose');
    if (closeBtn) closeBtn.addEventListener('click', closeImageGeneratorModal);

    const downloadBtn = document.getElementById('imgGenDownload');
    if (downloadBtn) {
      downloadBtn.addEventListener('click', () => {
        if (!lastImageUrl) return;
        const a = document.createElement('a');
        a.href = lastImageUrl;
        a.download = `pika-image-${Date.now()}.png`;
        a.target = '_blank';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      });
    }

    const againBtn = document.getElementById('imgGenAgain');
    if (againBtn) {
      againBtn.addEventListener('click', () => {
        closeImageGeneratorModal();
        // Re-trigger the last command or just close and let user speak again
        speak('What image would you like me to generate?');
      });
    }

    const retryBtn = document.getElementById('imgGenRetry');
    if (retryBtn) {
      retryBtn.addEventListener('click', () => {
        closeImageGeneratorModal();
        speak('Please try again with a different description.');
      });
    }
  });

  window.__PIKA_API__ = {
    speak,
    logLine,
    getStage: () => stage,
    sendCommand: sendToBackend,
    openImageGeneratorModal,
    closeImageGeneratorModal
  };
})();
