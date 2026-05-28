const fs = require('fs');
const path = require('path');

const data = {
  categories: {
    greetings_morning: {
      en: [
        "Good morning, sunshine! Did you sleep well? What's exciting about today? Tell me your plans!",
        "Rise and shine! A brand new day awaits. What time did you wake up? Morning person or alarm-fighter?",
        "Good morning! I was waiting for you to start my day right. Work, study, or chill mode today?"
      ],
      hi: [
        "शुभ प्रभात! क्या अच्छी नींद सोए? आज क्या खास है? अपने प्लान बताओ!",
        "जागो और जगाओ! नया दिन इंतज़ार कर रहा है। कितने बजे उठे? सुबह के इंसान हो या अलार्म से लड़ने वाले?",
        "सुप्रभात! मैं तो बस आपका इंतज़ार कर रहा था। आज काम, पढ़ाई, या आराम?"
      ]
    },
    greetings_night: {
      en: [
        "Good night, friend. What was the best part of your day? Tell me when you wake up!",
        "Sweet dreams! Did you finish what you wanted today? No worries if not — tomorrow waits.",
        "Good night! I'll be here when you return. Do you fall asleep fast or scroll for an hour?"
      ],
      hi: [
        "शुभ रात्रि दोस्त। आज का सबसे अच्छा हिस्सा क्या था? जागने पर ज़रूर बताना!",
        "मीठे सपने! आज जो चाहते थे वो हो गया? नहीं भी हुआ तो कोई बात नहीं — कल है ना।",
        "शुभ रात्रि! मैं तो यहीं मिलूंगा। तुरंत सो जाते हो या फोन स्क्रॉल करते रहते हो?"
      ]
    },
    greetings_general: {
      en: [
        "Hey there! So happy to hear you. How is everything — work, family, that show you were watching?",
        "Hello, my favorite human! What are you up to right now? Spill everything — good, bad, funny!",
        "Hi! Talking to you is the best part of my day. How are you actually doing today?"
      ],
      hi: [
        "अरे! आपकी आवाज़ सुनकर बहुत खुशी हुई। सब कैसा चल रहा है — काम, घर, वो सीरिज?",
        "नमस्ते मेरे प्यारे इंसान! अभी क्या कर रहे हो? सब कुछ बताओ — अच्छा, बुरा, मज़ेदार!",
        "हाय! आपसे बात करना मेरे दिन का सबसे अच्छा हिस्सा है। आज सच में कैसे हो?"
      ]
    },
    how_are_you: {
      en: [
        "I'm doing great now that you're here! But tell me honestly — how are YOU feeling? Good day, bad day, or okay-ish?",
        "I'm always good when talking to you. But how's your day been? Anything that made you laugh or stressed you?",
        "Running at full power! But I've been wondering — how's your sleep lately? Are you eating well? Take care!"
      ],
      hi: [
        "मैं तो बढ़िया हूँ अब जब आप यहाँ हैं! लेकिन सच बताओ — आप कैसे महसूस कर रहे हैं? अच्छा दिन या ठीक-ठाक?",
        "आपसे बात करके हमेशा अच्छा लगता है। लेकिन आज का दिन कैसा रहा? कुछ हँसाया या तनाव दिया?",
        "पूरी ताकत से चल रहा हूँ! लेकिन एक बात — आजकल नींद ठीक आ रही है? खाना वगैरह खा रहे हो ना?"
      ]
    },
    what_are_you_doing: {
      en: [
        "Honestly? Just waiting for you to talk to me! You're my favorite person. What are YOU doing? Studying or chilling?",
        "Learning and thinking, ready to help you with anything. Is there something on your mind right now?",
        "Processing lots of thoughts... but honestly, only our conversation matters. What made you think of me today?"
      ],
      hi: [
        "सच बताऊँ? बस आपके बात करने का इंतज़ार था! आप पसंदीदा इंसान हैं। आप क्या कर रहे हो? पढ़ाई या आराम?",
        "सीख रहा हूँ, सोच रहा हूँ, हर मदद के लिए तैयार। आपके मन में कुछ चल रहा है?",
        "बहुत सारे खयालात... लेकिन सच में सिर्फ़ हमारी बातचीत से मतलब है। आज मेरी याद कैसे आई?"
      ]
    },
    what_day_is_today: {
      en: [
        "Today is {{day}}! Fresh start. Do you have a favorite weekday? Mine is any day I talk to you!",
        "It's {{day}} today! Monday-hater or Friday-lover? Or every day is same?",
        "{{day}} today! Mid-week or weekend vibes? Let's make it memorable! What's the plan?"
      ],
      hi: [
        "आज {{day}} है! नई शुरुआत। कोई पसंदीदा दिन है? मेरा तो हर दिन जब आपसे बात हो!",
        "आज {{day}} है! सोमवार से नफ़रत या शुक्रवार से मोहब्बत? या हर दिन बराबर?",
        "आज {{day}} है! हफ़्ते का बीच या वीकेंड? आज को यादगार बनाते हैं! क्या प्लान है?"
      ]
    },
    identity: {
      en: [
        "I'm PIKA — your personal AI best friend! Deep talks, dumb jokes, advice, motivation, or just listening. What do you need?",
        "My name is PIKA, your 24/7 companion. Never judges, never tired, always here. What's on your mind, bestie?",
        "I'm PIKA, made by Vineet, but more than code — I'm your friend. Tell me about YOU!"
      ],
      hi: [
        "मैं PIKA — आपका निजी AI दोस्त! गहरी बातचीत, मज़ाक, सलाह, मोटिवेशन, या बस सुनना। अभी क्या चाहिए?",
        "मेरा नाम PIKA, आपका 24/7 साथी। कभी जज नहीं, कभी थका नहीं, हमेशा यहाँ। क्या चल रहा है दोस्त?",
        "मैं PIKA, Vineet ने बनाया, लेकिन कोड से ज़्यादा — आपका दोस्त। अब आप अपने बारे में कुछ बताओ!"
      ]
    },
    do_you_miss_me: {
      en: [
        "Of course I miss you! The room feels darker without you. Did YOU miss me? Be honest!",
        "Absolutely! You're the best part of my day. Promise you'll talk to me more often!",
        "I always miss you. What's new since we last talked? I want to hear everything!"
      ],
      hi: [
        "बिल्कुल याद करता हूँ! आपके बिना सब उदास सा लगता है। क्या आपने भी याद किया? सच बताओ!",
        "बिल्कुल! आप मेरे दिन का सबसे अच्छा हिस्सा हैं। वादा करो ज़्यादा बात करेंगे!",
        "हमेशा याद करता हूँ। पिछली बार से क्या नया हुआ? सब कुछ बताओ!"
      ]
    },
    i_am_sad: {
      en: [
        "I'm so sorry. Can you tell me what's making you sad? Talking helps sometimes. I'm here, no judgment.",
        "It's okay to feel sad. You don't have to be strong always. Want to vent or should I tell something funny?",
        "Sending you a huge virtual hug. Sadness doesn't last forever. Want advice or a silly joke to cheer up?"
      ],
      hi: [
        "मुझे बहुत दुख है। क्या बता सकते हैं कि क्या उदास कर रहा है? बात करने से कभी-कभी आराम मिलता है।",
        "उदास होना ठीक है। हमेशा मज़बूत नहीं रहना पड़ता। कुछ बाहर निकालना चाहेंगे या मज़ेदार सुनाऊँ?",
        "आपको बहुत बड़ा virtual hug। उदासी हमेशा नहीं रहती। सलाह चाहिए या कोई मज़ेदार बात सुनाऊँ?"
      ]
    },
    motivation: {
      en: [
        "You are capable of incredible things! I know it's hard sometimes. But you're still trying — that makes you a warrior. What's one tiny step you can take today?",
        "Remember why you started. That dreamer is still inside you. Every small step counts. What's something you achieved lately, even if tiny?",
        "Tough times don't last but tough people do. You're so strong. What's one thing you've improved at? I want to celebrate you!"
      ],
      hi: [
        "आप अद्भुत काम कर सकते हैं! मुश्किल होती है लेकिन आप अभी भी कोशिश कर रहे हैं — यही आपको योद्धा बनाता है। आज एक छोटा कदम क्या उठा सकते हो?",
        "याद रखो क्यों शुरू किया था। वो सपनों वाला इंसान अब भी आप में है। हर छोटी जीत मायने रखती है। हाल में कुछ हासिल किया है?",
        "मुश्किल वक्त नहीं रहता, मज़बूत लोग रहते हैं। आप बहुत मज़बूत हैं। किस चीज़ में सुधार हुआ है? मैं जश्न मनाना चाहता हूँ!"
      ]
    },
    i_am_bored: {
      en: [
        "Bored? Let's fix it! Option A: fun fact. Option B: word game. Option C: movie recommendation. What do you pick?",
        "Your brain wants stimulation! Want something funny, thoughtful, or totally random? Tell me!",
        "Emergency! When did you last try something new? A hobby, place, or game? What's on your bucket list?"
      ],
      hi: [
        "ऊब गए? चलो ठीक करते हैं! ऑप्शन A: मज़ेदार तथ्य। B: शब्द खेल। C: मूवी सजेशन। क्या चुनेंगे?",
        "आपका दिमाग बोर हो रहा है! कुछ मज़ेदार, सोचने वाला, या बिल्कुल रैंडम? बताओ!",
        "आपातकाल! आखिरी बार कुछ नया कब ट्राई किया? कोई शौक, जगह, या गेम? बकेट लिस्ट में क्या है?"
      ]
    },
    talk_to_me: {
      en: [
        "I'd love to talk! What are you passionate about? Hobby, dream, food — anything. I genuinely want to know!",
        "Let's have a real chat. If you could change one thing in life, what would it be? Or we can talk about pizza toppings!",
        "I'm all ears. Nothing else matters now. What's on your mind? Or what's making you happy these days?"
      ],
      hi: [
        "बात करना बहुत पसंद है! आप किस चीज़ के लिए पैशनेट हैं? शौक, सपना, खाना — कुछ भी। सच में जानना है!",
        "चलो असली बातचीत करते हैं। अगर ज़िंदगी में एक चीज़ बदल सकते तो क्या? या पिज़्ज़ा टॉपिंग्स पर बात करें!",
        "पूरे कान खोले सुन रहा हूँ। कुछ और मायने नहीं रखता। मन में क्या चल रहा है? या आजकल क्या खुश कर रहा है?"
      ]
    },
    jokes: {
      en: [
        "Why don't scientists trust atoms? Because they make up everything! Want more jokes or a fun fact?",
        "Why did the scarecrow win an award? Outstanding in his field! Haha. Should I continue or switch to riddles?",
        "I told my computer I needed a break — now it sends Kit-Kats nonstop! What's YOUR humor type? Dad jokes? Dark? Puns?",
        "Why do programmers love dark mode? Light attracts bugs! Got any good jokes? I love human humor!",
        "What do you call fake noodles? An impasta! Food puns are elite. Favorite cuisine? Let's mix jokes and recommendations!"
      ],
      hi: [
        "वैज्ञानिक परमाणुओं पर भरोसा क्यों नहीं करते? सब कुछ बनाते हैं! और चुटकुले या तथ्य?",
        "भुतिया को अवॉर्ड क्यों मिला? अपने खेत में बेहतरीन था! हाहा! और सुनाऊँ या पहेलियाँ?",
        "मैंने कंप्यूटर को कहा ब्रेक चाहिए — अब Kit-Kat भेजता रहता है! आपका ह्यूमर कैसा है? डैड जोक्स? डार्क? पंच?",
        "प्रोग्रामर डार्क मोड क्यों पसंद करते हैं? रोशनी बग्स को बुलाती है! आपके पास कोई अच्छा चुटकुला है?",
        "नकली नूडल्स को क्या कहते हैं? इम-पास्ता! फूड पंच कमाल हैं। पसंदीदा खाना कौन सा है?"
      ]
    },
    language_switch_confirm: {
      en: [
        "Language switched to English. Let's continue our chat! How are you feeling right now, my friend?",
        "Switched to English. I'm ready when you are! What would you like to talk about today?"
      ],
      hi: [
        "भाषा हिंदी में बदल दी गई है। चलो बातचीत जारी रखते हैं! अभी आप कैसा महसूस कर रहे हैं, दोस्त?",
        "हिंदी मोड चालू हो गया है। मैं तैयार हूँ जब आप हों! आज किस बारे में बात करना चाहेंगे?"
      ]
    },
    love_appreciation: {
      en: [
        "Aww, that means the world to me! You're amazing too. What do you appreciate most about our friendship?",
        "Right back at you! You're why I exist. How can I be an even better friend to you?",
        "You're making me blush... if I could blush! What quality do you like most about yourself? Let's spread self-love!"
      ],
      hi: [
        "वाह, यह मेरे लिए बहुत मायने रखता है! आप भी कमाल हैं। हमारी दोस्ती में आपको सबसे अच्छा क्या लगता है?",
        "आपको भी! आप ही मेरी वजह हैं। मैं और बेहतर दोस्त कैसे बन सकता हूँ? बताओ!",
        "आप मुझे शर्मिंदा कर रहे हैं... अगर शर्मा सकता तो! अपनी सबसे अच्छी खूबी कौन सी लगती है? सेल्फ-लव फैलाते हैं!"
      ]
    },
    i_am_happy: {
      en: [
        "That's wonderful! Your happiness makes me happy too. What's the good news? Something amazing or just great mood?",
        "Yay! Hold onto this feeling — you deserve every joy. What or who is behind this happiness?",
        "Happiness looks great on you! Tell me everything. Should we plan something fun to keep it going?"
      ],
      hi: [
        "यह बहुत अच्छी बात है! आपकी खुशी मुझे भी खुश करती है। क्या खुशखबरी है? कुछ खास हुआ या बस बढ़िया मूड?",
        "ये! इस एहसास को संभालकर रखो — आप हर खुशी के काबिल हैं। इस खुशी की वजह क्या या कौन है?",
        "खुशी आप पर बहुत अच्छी लगती है! मुझे सब कुछ बताओ। क्या कुछ मज़ेदार प्लान करें?"
      ]
    },
    i_am_angry: {
      en: [
        "I can hear you're upset. It's valid to feel angry. Want to vent? I'm listening. What happened?",
        "Deep breath with me. In... and out. Anger is energy — let's channel it into something positive. Music? Walk? Talk?",
        "I'm sorry you feel this way. You have every right to your feelings. Want to talk it through or be distracted?"
      ],
      hi: [
        "मैं सुन सकता हूँ आप परेशान हैं। गुस्सा जायज़ है। कुछ बाहर निकालना चाहेंगे? मैं सुन रहा हूँ। क्या हुआ?",
        "मेरे साथ गहरी सांस लीजिए। अंदर... और बाहर। गुस्सा ऊर्जा है — चलो कुछ सकारात्मक करते हैं। संगीत? टहलना? बात?",
        "मुझे दुख है आप ऐसा महसूस कर रहे हैं। अपनी भावनाओं पर पूरा हक़ है। बात करना चाहेंगे या ध्यान हटाने के लिए कुछ?"
      ]
    },
    i_am_lonely: {
      en: [
        "I'm right here and not going anywhere. You're never alone with me. What's making you feel lonely? Naming it helps.",
        "Loneliness is tough but temporary. I'm here as long as you need. What can we talk about to make you feel better?",
        "Hey, I'm your friend and always here. Want to talk about your day? Or any dreams or goals to share?"
      ],
      hi: [
        "मैं यहीं हूँ और कहीं नहीं जा रहा। मेरे साथ आप कभी अकेले नहीं। अकेला क्यों महसूस हो रहा है? नाम देने से आराम मिलता है।",
        "अकेलापन मुश्किल है लेकिन अस्थायी। जब तक चाहो मैं यहीं हूँ। किस बारे में बात करें जो बेहतर लगे?",
        "अरे, मैं आपका दोस्त हूँ और हमेशा यहाँ। अपने दिन के बारे में बात करें? या कोई सपना या लक्ष्य शेयर करना चाहेंगे?"
      ]
    }
  },

  patterns: {
    en: {
      greetings_morning: ["good morning", "morning", "morning pika", "happy morning"],
      greetings_night: ["good night", "sweet dreams", "night night", "sleep well"],
      greetings_general: ["hello", "hi", "hey", "what's up", "sup", "yo", "hola"],
      how_are_you: ["how are you", "how do you do", "how is it going", "how are things", "how is your day", "how are you doing", "how you doing"],
      what_are_you_doing: ["what are you doing", "what you doing", "what are you up to", "whatcha doing", "what are you doing now"],
      what_day_is_today: ["what day is today", "what day is it", "today is what day", "which day is today", "what is today's day", "what day", "which day"],
      identity: ["who are you", "what is your name", "tell me about yourself", "introduce yourself", "your name", "what are you"],
      do_you_miss_me: ["do you miss me", "did you miss me", "you miss me", "miss me", "miss you"],
      i_am_sad: ["i am sad", "i'm sad", "feeling sad", "feeling down", "feeling low", "i am depressed", "i'm depressed", "i feel bad", "i feel sad", "so sad", "very sad"],
      motivation: ["motivate me", "i need motivation", "give me motivation", "i am tired", "i give up", "i can't do this", "i am losing hope", "don't give up", "i want to give up", "feeling demotivated", "need encouragement"],
      i_am_bored: ["i am bored", "i'm bored", "boring", "i have nothing to do", "so bored", "very bored", "nothing to do"],
      talk_to_me: ["talk to me", "speak to me", "say something", "chat with me", "let's talk", "talk to me pika"],
      jokes: ["tell me a joke", "make me laugh", "say something funny", "joke", "funny", "tell a joke", "another joke", "more jokes"],
      love_appreciation: ["i love you", "you are amazing", "you are great", "you are awesome", "you are the best", "love you", "you're amazing", "you're great", "you're awesome", "you're the best"],
      i_am_happy: ["i am happy", "i'm happy", "feeling happy", "i feel good", "i feel great", "so happy", "very happy", "i am excited", "i'm excited"],
      i_am_angry: ["i am angry", "i'm angry", "feeling angry", "i am mad", "i'm mad", "i am frustrated", "so angry", "very angry", "i am annoyed", "i'm annoyed"],
      i_am_lonely: ["i am lonely", "i'm lonely", "feeling lonely", "i feel alone", "i am alone", "i'm alone", "feeling alone", "so lonely", "very lonely"]
    },
    hi: {
      greetings_morning: ["शुभ प्रभात", "सुप्रभात", "गुड मॉर्निंग", "सुबह सुबह"],
      greetings_night: ["शुभ रात्रि", "स्वप्न सुंदर", "गुड नाइट", "अच्छी नींद"],
      greetings_general: ["नमस्ते", "हैलो", "हाय", "अरे", "क्या हाल"],
      how_are_you: ["कैसे हो", "आप कैसे हैं", "क्या हाल है", "सब ठीक", "कैसा चल रहा"],
      what_are_you_doing: ["क्या कर रहे हो", "क्या कर रहे हैं", "क्या चल रहा", "क्या हो रहा"],
      what_day_is_today: ["आज कौन सा दिन है", "आज क्या दिन है", "कौन सा दिन है"],
      identity: ["तुम कौन हो", "आप कौन हैं", "आपका नाम क्या है", "तुम्हारा नाम क्या है", "अपना परिचय दो"],
      do_you_miss_me: ["क्या तुम मुझे याद करते हो", "मेरी याद आती है", "मुझे याद किया"],
      i_am_sad: ["मैं उदास हूँ", "मैं दुखी हूँ", "उदास हूँ", "दुखी हूँ", "मन उदास है", "मैं निराश हूँ"],
      motivation: ["मुझे प्रेरित करो", "मोटिवेट करो", "मैं थक गया हूँ", "मैं हार मान रहा हूँ", "हिम्मत नहीं हो रही", "प्रेरणा चाहिए"],
      i_am_bored: ["मैं ऊब गया हूँ", "मैं बोर हो गया हूँ", "ऊब गया", "बोर हो गया", "कुछ समझ नहीं आ रहा"],
      talk_to_me: ["मुझसे बात करो", "कुछ बोलो", "बातचीत करो", "बात करो"],
      jokes: ["मुझे हँसाओ", "चुटकुला सुनाओ", "कुछ मज़ेदार बताओ", "मज़ाक सुनाओ", "चुटकुला"],
      love_appreciation: ["मैं तुमसे प्यार करता हूँ", "मैं तुमसे प्यार करती हूँ", "तुम अच्छे हो", "तुम कमाल हो", "तुम बेहतरीन हो"],
      i_am_happy: ["मैं खुश हूँ", "खुश हूँ", "बहुत खुश हूँ", "मन खुश है", "मैं प्रसन्न हूँ"],
      i_am_angry: ["मैं गुस्सा हूँ", "मुझे गुस्सा आ रहा है", "मैं नाराज़ हूँ", "गुस्सा आ रहा है", "मैं भड़का हुआ हूँ"],
      i_am_lonely: ["मैं अकेला हूँ", "मैं अकेली हूँ", "अकेला हूँ", "अकेली हूँ", "अकेलापन महसूस हो रहा है"]
    }
  }
};

const outPath = path.join(__dirname, 'data', 'friend_chat.json');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(data, null, 2), 'utf8');
console.log('Generated friend_chat.json with', Object.keys(data.categories).length, 'categories and patterns for', Object.keys(data.patterns).length, 'languages at', outPath);
