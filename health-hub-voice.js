(function() {
  'use strict';
  
  // Voice Health Assistant for Health Hub
  const MEDICAL_DATA = {}; // Loaded from JSONs
  let recognition, synthesis;
  let chatHistory = [];
  let currentSession = [];
  
  // Initialize
  async function initVoiceHealth() {
    loadMedicalData();
    initSpeech();
    renderChatInterface();
  }
  
  async function loadMedicalData() {
    try {
      MEDICAL_DATA.conditions = await fetch('./data/medical_conditions.json').then(r => r.json());
      // Load other JSONs as needed
    } catch (e) {
      console.error('Medical data load failed', e);
    }
  }
  
  function initSpeech() {
    recognition = new (window.SpeechRecognition || window.webkitSpeechRecognition)();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = 'en-US';
    
    recognition.onresult = handleVoiceInput;
    recognition.onerror = (e) => console.error('Voice error:', e.error);
    
    synthesis = window.speechSynthesis;
  }
  
  function renderChatInterface() {
    const stage = document.getElementById('medHubStage');
    if (!stage) return;
    
    stage.innerHTML = `
      <div class="med-chat-container">
        <div id="chatHistory" class="med-chat-log"></div>
        <div class="med-chat-input">
          <button id="voiceBtn" class="med-btn">🎤 Speak Symptoms</button>
          <button id="clearChat" class="med-btn secondary">Clear</button>
        </div>
        <p class="med-muted">Say symptoms like "fever and headache" or "chest pain"</p>
        <div class="med-disclaimer">Not medical advice - consult doctor.</div>
      </div>
    `;
    
    document.getElementById('voiceBtn').onclick = () => recognition.start();
    document.getElementById('clearChat').onclick = () => {
      chatHistory = [];
      renderChatHistory();
    };
  }
  
  function handleVoiceInput(event) {
    const transcript = event.results[event.results.length - 1][0].transcript;
    addToChat('You', transcript);
    currentSession.push(transcript.toLowerCase());
    
    const analysis = analyzeSymptoms(transcript.toLowerCase());
    speak(analysis.response);
    addToChat('AI', analysis.response);
    
    if (analysis.emergency) showEmergency(analysis);
  }
  
  function analyzeSymptoms(text) {
    let matches = [];
    let emergency = false;
    
    MEDICAL_DATA.conditions?.forEach(condition => {
      const symptomMatch = condition.symptoms.some(s => text.includes(s.toLowerCase()));
      if (symptomMatch) {
        matches.push(condition);
        if (condition.emergency) emergency = true;
      }
    });
    
    if (matches.length === 0) {
      return {
        response: 'I heard your symptoms. Common possibilities include viral infection or fatigue. Rest, hydrate, paracetamol if fever. Monitor and see doctor if persists >2 days.',
        followup: ['How long?', 'Severity?', 'Fever?']
      };
    }
    
    const topMatch = matches[0];
    const response = `Possible: ${topMatch.name}
Symptoms: ${topMatch.symptoms.join(', ')}
Cause: ${topMatch.causes || 'Infection/stress'}
Treatment: ${topMatch.treatment}
Advice: ${topMatch.advice}`;
    
    return { response, emergency, condition: topMatch.name };
  }
  
  function speak(text) {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.9;
    utterance.pitch = 1.1;
    synthesis.speak(utterance);
  }
  
  function addToChat(sender, text) {
    chatHistory.push({ sender, text, time: new Date().toLocaleTimeString() });
    renderChatHistory();
  }
  
  function renderChatHistory() {
    const historyDiv = document.getElementById('chatHistory');
    historyDiv.innerHTML = chatHistory.map(msg => 
      `<div class="med-chat-msg ${msg.sender.toLowerCase()}">
        <strong>${msg.sender}:</strong> ${msg.text}
        <small>${msg.time}</small>
      </div>`
    ).join('');
    historyDiv.scrollTop = historyDiv.scrollHeight;
  }
  
  function showEmergency(analysis) {
    const stage = document.getElementById('medHubStage');
    stage.innerHTML += `
      <div class="med-emergency-alert">
        <h4>🚨 EMERGENCY - ${analysis.condition}</h4>
        <p>Call 108/112 immediately. Stay calm.</p>
        <a href="tel:108" class="med-btn danger">Call 108</a>
      </div>
    `;
    speak('Emergency detected. Call ambulance now.');
  }
  
  // Export for Health Hub integration
  window.voiceHealthAssistant = {
    init: initVoiceHealth,
    analyze: analyzeSymptoms,
    speak,
    getCurrentUser: () => window.currentUser
  };
  
  // Auto-init when Health Hub opens
  const observer = new MutationObserver(() => {
    if (!document.getElementById('medicalHub').hasAttribute('hidden')) {
      setTimeout(initVoiceHealth, 500);
    }
  });
  observer.observe(document.getElementById('medicalHub'), { attributes: true });
  
})();

