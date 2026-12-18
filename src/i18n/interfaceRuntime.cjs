const protectionAliases=require('./propertyProtectionAliases.json');
const protectionCopy=require('./propertyProtectionCopy.json');
const copy = require('./interfaceCopy.json');
let language = 'en';
const listeners = new Set();
const normalize = value => value.replace(/\s+/g, ' ').trim().toLowerCase();
const protectionEntries=new Map(Object.entries(protectionCopy.en).map(([key,value])=>[normalize(value),Object.fromEntries(Object.entries(protectionCopy).map(([lang,values])=>[lang,values[key]]))]));
const setInterfaceLanguage = value => { if (language === value) return; language = value; listeners.forEach(listener => listener()); };
const getInterfaceLanguage = () => language;
const subscribeInterfaceLanguage = listener => { listeners.add(listener); return () => listeners.delete(listener); };
const getInterfaceTranslationEntry = text => {
  if (typeof text !== 'string') return undefined;
  const canonical = protectionAliases[normalize(text)] || text;
  return protectionEntries.get(normalize(canonical)) || copy[normalize(canonical)] || copy[normalize(canonical).replace(/_/g, ' ')];
};
const translateUi = (text, variables = {}) => {
  if (typeof text !== 'string') return text;
  // Never render a raw translation key (e.g. agent_dashboard.no_assignment_title).
  if (/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(text.trim()) && text.includes('_') && !getInterfaceTranslationEntry(text)) {
    const humanised = text.trim().split('.').pop().replace(/_/g, ' ');
    return humanised.charAt(0).toUpperCase() + humanised.slice(1);
  }
  text=protectionAliases[normalize(text)]||text;
  const entry = getInterfaceTranslationEntry(text);
  const translated = language === 'en' || !entry?.[language] ? text : (text.match(/^\s*/)[0] + entry[language].trim() + text.match(/\s*$/)[0]);
  return translated.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key) => variables[key] == null ? match : String(variables[key]));
};
module.exports = { setInterfaceLanguage, getInterfaceLanguage, subscribeInterfaceLanguage, getInterfaceTranslationEntry, translateUi };
