import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Keychain from 'react-native-keychain';

const service = type => 'com.rentalhubng.survey-draft.v3.' + (type === 'landlord' ? 'landlord' : 'tenant');
const valid = value => typeof value === 'string' && /^[A-Za-z0-9_-]{24,64}$/.test(value);
export const surveyDraftStorage = {
  async get(type) { const saved = await Keychain.getGenericPassword({service:service(type)}); return saved && valid(saved.password) ? saved.password : ''; },
  async save(type, token) { if (!valid(token)) throw new Error('Invalid survey draft'); await Keychain.setGenericPassword('survey-draft',token,{service:service(type),accessible:Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY}); },
  async clear(type) { await Keychain.resetGenericPassword({service:service(type)}); },
};

// Authenticated survey answers draft: answers typed while offline (or before
// an autosave lands) are kept on this device, keyed by the server response
// id, so reopening the survey restores them instead of losing them. The
// draft is cleared once the server confirms the save / completion.
const answersKey = responseId => 'rentalhub:survey-answers-draft:v1:' + String(responseId);
export const surveyAnswersDraft = {
  async get(responseId) {
    if (!responseId) return null;
    try {
      const raw = await AsyncStorage.getItem(answersKey(responseId));
      const parsed = raw ? JSON.parse(raw) : null;
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
    } catch { return null; }
  },
  async save(responseId, answers) {
    if (!responseId || !answers || typeof answers !== 'object') return;
    try { await AsyncStorage.setItem(answersKey(responseId), JSON.stringify(answers)); } catch {}
  },
  async clear(responseId) {
    if (!responseId) return;
    try { await AsyncStorage.removeItem(answersKey(responseId)); } catch {}
  },
};
