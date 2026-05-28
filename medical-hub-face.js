(function() {
  'use strict';

  // Face recognition module helpers
  window.faceHelpers = {
    // Draw bounding box + info text on canvas
    drawFaceBox: function(canvas, detection, label, color) {
      const ctx = canvas.getContext('2d');
      const box = detection.detection ? detection.detection.box : detection.box;
      if (!box) return;
      ctx.strokeStyle = color || '#00ff00';
      ctx.lineWidth = 2;
      ctx.strokeRect(box.x, box.y, box.width, box.height);
      if (label) {
        ctx.fillStyle = color || '#00ff00';
        ctx.font = '14px sans-serif';
        ctx.fillText(label, box.x, box.y - 4);
      }
    },

    // Get dominant emotion from face-api results
    getDominantEmotion: function(expressions) {
      if (!expressions) return null;
      let best = null, bestScore = 0;
      for (const [key, value] of Object.entries(expressions)) {
        if (value > bestScore) { bestScore = value; best = key; }
      }
      return { emotion: best, score: bestScore };
    },

    // Speak greeting aloud
    speakGreeting: function(name) {
      const greeting = 'Hello master ' + name;
      if (window.__PIKA_API__ && window.__PIKA_API__.speak) {
        window.__PIKA_API__.speak(greeting);
      } else if (window.speechSynthesis) {
        const u = new SpeechSynthesisUtterance(greeting);
        u.rate = 1.0; u.pitch = 1.0;
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(u);
      }
    },

    // Get health tip based on emotion
    getEmotionTip: function(emotion, tipsData) {
      const map = {
        happy: 'joy boosts immunity. Keep smiling!',
        sad: 'try a short walk or call a friend.',
        angry: 'deep breathing helps. Try 4-7-8 technique.',
        fearful: 'ground yourself: 5 things you see, 4 you hear.',
        disgusted: 'fresh air and water can help reset.',
        surprised: 'take a moment to breathe and assess.',
        neutral: 'maintain balance with regular breaks.'
      };
      const base = map[emotion] || 'stay mindful and take care.';
      const extra = tipsData && tipsData.daily_tips ? tipsData.daily_tips[0] : '';
      return base + (extra ? ' ' + extra : '');
    }
  };

  console.log('Medical Hub Face module loaded');
})();

