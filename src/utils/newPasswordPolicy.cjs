const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{10,}$/;

function isPasswordWithinByteLimit(password) {
  let bytes = 0;
  for (const character of password) {
    bytes += character.length === 2 ? 4 : character.charCodeAt(0) <= 0x7f ? 1 : character.charCodeAt(0) <= 0x7ff ? 2 : 3;
    if (bytes > 72) return false;
  }
  return true;
}

const passwordLengthMessage = 'Use a shorter password. The limit is 72 bytes, and some characters use more than one byte.';
const passwordRulesMessage = 'Password must be at least 10 characters and include uppercase, lowercase, a number, and a special character.';

module.exports = { isPasswordWithinByteLimit, passwordLengthMessage, passwordPattern, passwordRulesMessage };
