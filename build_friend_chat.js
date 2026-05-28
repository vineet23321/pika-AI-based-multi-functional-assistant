const fs = require('fs');
const path = require('path');

// Minimal complete builder - references generate_friend_chat.js as the canonical source
// This file exists as an alternative build entry point

const data = require('./generate_friend_chat.js');

// If run directly, regenerate the JSON
if (require.main === module) {
  const outPath = path.join(__dirname, 'data', 'friend_chat.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  // Note: generate_friend_chat.js already writes the file when executed
  console.log('Build complete. Use node generate_friend_chat.js to regenerate data/friend_chat.json');
}
