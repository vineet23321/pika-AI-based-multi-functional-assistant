const fs = require('fs');
const path = require('path');

// Version 2 of the friend chat generator
// Uses the same canonical data from generate_friend_chat.js
// but can be extended with additional categories in future

console.log('This file delegates to generate_friend_chat.js for the canonical dataset.');
console.log('Run: node generate_friend_chat.js');

// If executed directly, just run the main generator
if (require.main === module) {
  require('./generate_friend_chat.js');
}
