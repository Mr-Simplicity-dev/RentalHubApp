import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const TOKEN_SERVICE = 'com.rentalhubng.auth.token';
const SESSION_TOKEN_SERVICE = 'com.rentalhubng.auth.session-token';
const USER_SERVICE = 'com.rentalhubng.auth.user';
const IMPERSONATION_SERVICE = 'com.rentalhubng.auth.impersonation-original';

const SECURE_RECORDS = Object.freeze({
  token: {
    service: TOKEN_SERVICE,
    username: 'token',
    storageKey: 'token',
  },
  sessionToken: {
    service: SESSION_TOKEN_SERVICE,
    username: 'session_token',
    storageKey: 'session_token',
  },
  user: {
    service: USER_SERVICE,
    username: 'user',
    storageKey: 'user',
  },
  impersonation: {
    service: IMPERSONATION_SERVICE,
    username: 'original_session',
    storageKey: 'impersonation_original_session',
  },
});

const FALLBACK_MARKER_PREFIX = 'rentalhub_secure_fallback:';
const CSRF_STORAGE_KEY = 'rentalhub_csrf_token';

let Keychain = null;
if (Platform.OS !== 'web') {
  try {
    Keychain = require('react-native-keychain');
  } catch (error) {
    Keychain = null;
  }
}

let legacyUserMigrationComplete = false;
let legacyUserMigrationPromise = null;

const hasKeychain = () =>
  Boolean(
    Keychain &&
      typeof Keychain.getGenericPassword === 'function' &&
      typeof Keychain.setGenericPassword === 'function' &&
      typeof Keychain.resetGenericPassword === 'function'
  );

const getKeychainOptions = (service) => {
  const options = { service };
  const accessible = Keychain?.ACCESSIBLE?.WHEN_UNLOCKED_THIS_DEVICE_ONLY;

  if (accessible) {
    options.accessible = accessible;
  }

  return options;
};

const getFallbackMarkerKey = (record) =>
  `${FALLBACK_MARKER_PREFIX}${record.storageKey}`;

const isNonEmptyString = (value) =>
  typeof value === 'string' && value.trim().length > 0;

const parseStoredObject = (value) => {
  if (!isNonEmptyString(value)) {
    return null;
  }

  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed
      : null;
  } catch (error) {
    return null;
  }
};

const removeAsyncKeys = async (keys) => {
  const results = await Promise.allSettled(
    keys.map(async (key) => {
      await AsyncStorage.removeItem(key);
    })
  );

  return results.every((result) => result.status === 'fulfilled');
};

const clearFallback = async (record) =>
  removeAsyncKeys([record.storageKey, getFallbackMarkerKey(record)]);


const volatileCredentials = new Map();
const blockedRecords = new Set();
const BLOCKED_PREFIX = 'rentalhub_keychain_blocked:';
let operations = Promise.resolve();
let legacyStorageClean = false;

const serialize = operation => {
  const result = operations.then(operation);
  operations = result.catch(() => {});
  return result;
};

const blockedKey = record => BLOCKED_PREFIX + record.storageKey;

async function invalidateKeychain(record) {
  blockedRecords.add(record);
  try { await AsyncStorage.setItem(blockedKey(record), '1'); } catch {}
  const cleared = await resetKeychainRecord(record);
  if (cleared) {
    blockedRecords.delete(record);
    await removeAsyncKeys([blockedKey(record)]);
  }
  return cleared;
}

async function cleanLegacyStorage() {
  if (legacyStorageClean) return true;
  const authRecords = [SECURE_RECORDS.token, SECURE_RECORDS.sessionToken];
  let oldAuth;
  try {
    oldAuth = await Promise.all(authRecords.map(async record =>
      (await AsyncStorage.getItem(record.storageKey)) != null
      || (await AsyncStorage.getItem(getFallbackMarkerKey(record))) === 'pending'
    ));
  } catch {
    return false;
  }
  // A plaintext token can belong to a newer or different login than Keychain.
  // Drop both saved session tokens so that an older identity cannot come back.
  if (oldAuth.some(Boolean)) await Promise.all(authRecords.map(invalidateKeychain));
  const cleared = await Promise.all(Object.values(SECURE_RECORDS).map(clearFallback));
  legacyStorageClean = cleared.every(Boolean);
  return legacyStorageClean;
}

const resetKeychainRecord = async (record) => {
  if (!hasKeychain()) {
    return Platform.OS === 'web';
  }

  try {
    await Keychain.resetGenericPassword({ service: record.service });
    return true;
  } catch (error) {
    return false;
  }
};

const writeKeychainValue = async (record, value) => {
  const written = await Keychain.setGenericPassword(
    record.username,
    value,
    getKeychainOptions(record.service)
  );
  if (!written) throw new Error('Secure storage rejected the write.');
};

const migrateLegacyUserCredential = async () => {
  if (!hasKeychain() || legacyUserMigrationComplete) {
    return legacyUserMigrationComplete;
  }

  if (legacyUserMigrationPromise) {
    return legacyUserMigrationPromise;
  }

  legacyUserMigrationPromise = (async () => {
    let legacyCredentials;

    try {
      legacyCredentials = await Keychain.getGenericPassword({
        service: TOKEN_SERVICE,
      });
    } catch (error) {
      return false;
    }

    if (!legacyCredentials || legacyCredentials.username !== 'user') {
      legacyUserMigrationComplete = true;
      return true;
    }

    const legacyUser = parseStoredObject(legacyCredentials.password);

    if (!legacyUser) {
      const removed = await resetKeychainRecord(SECURE_RECORDS.token);
      legacyUserMigrationComplete = removed;
      return removed;
    }

    let currentUserCredentials;

    try {
      currentUserCredentials = await Keychain.getGenericPassword({
        service: USER_SERVICE,
      });
    } catch (error) {
      return false;
    }

    const currentUser =
      currentUserCredentials?.username === 'user'
        ? parseStoredObject(currentUserCredentials.password)
        : null;

    if (!currentUser) {
      try {
        await writeKeychainValue(
          SECURE_RECORDS.user,
          legacyCredentials.password
        );
      } catch (error) {
        return false;
      }
    }

    await clearFallback(SECURE_RECORDS.user);

    // The old user credential occupied the token service. The user is safely in
    // its dedicated service before this legacy slot is removed.
    const legacyRemoved = await resetKeychainRecord(SECURE_RECORDS.token);
    legacyUserMigrationComplete = legacyRemoved;
    return legacyRemoved;
  })();

  try {
    return await legacyUserMigrationPromise;
  } finally {
    legacyUserMigrationPromise = null;
  }
};


const saveSecureValue = async (record, value) => {
  if (!isNonEmptyString(value)) return false;
  const clean = await cleanLegacyStorage();
  if (record === SECURE_RECORDS.impersonation && (!hasKeychain() || !clean)) return false;
  if (record === SECURE_RECORDS.token) await migrateLegacyUserCredential();

  if (hasKeychain()) {
    try {
      await writeKeychainValue(record, value);
      blockedRecords.delete(record);
      await removeAsyncKeys([blockedKey(record)]);
      volatileCredentials.delete(record);
      return true;
    } catch {
      await invalidateKeychain(record);
    }
  }

  if (record === SECURE_RECORDS.impersonation) return false;
  volatileCredentials.set(record, value);
  return true;
};

const readSecureValue = async (record, isValid = isNonEmptyString) => {
  const clean = await cleanLegacyStorage();
  const currentValue = volatileCredentials.get(record);
  if (isValid(currentValue)) return currentValue;
  if (!clean || !hasKeychain() || blockedRecords.has(record)) return null;
  try {
    if ((await AsyncStorage.getItem(blockedKey(record))) === '1') return null;
    if (record === SECURE_RECORDS.token || record === SECURE_RECORDS.user) {
      await migrateLegacyUserCredential();
    }
    const credentials = await Keychain.getGenericPassword({ service: record.service });
    return credentials?.username === record.username && isValid(credentials.password)
      ? credentials.password : null;
  } catch {
    return null;
  }
};

const clearSecureRecord = async record => {
  volatileCredentials.delete(record);
  const [reset, scrubbed] = await Promise.all([invalidateKeychain(record), clearFallback(record)]);
  return reset && scrubbed;
};

export const storageService = {
  saveToken: async (token) => {
    if (token) {
      await serialize(() => saveSecureValue(SECURE_RECORDS.token, token));
    }
  },

  getToken: async () =>
    serialize(() => readSecureValue(SECURE_RECORDS.token)),

  saveSessionToken: async (token) => {
    if (token) {
      await serialize(() => saveSecureValue(SECURE_RECORDS.sessionToken, token));
    }
  },

  getSessionToken: async () =>
    serialize(() => readSecureValue(SECURE_RECORDS.sessionToken)),

  clearSessionToken: async () => {
    await serialize(() => clearSecureRecord(SECURE_RECORDS.sessionToken));
  },

  saveUser: async (user) => {
    if (!user) return;
    await serialize(async () => {
      // Same-account partial saves must not wipe role/avatar fields.
      let nextUser = user;
      try {
        const serialized = await readSecureValue(
          SECURE_RECORDS.user,
          (value) => Boolean(parseStoredObject(value))
        );
        const current = parseStoredObject(serialized);
        if (current && (user.id == null || String(user.id) === String(current.id))) {
          nextUser = { ...current, ...user };
          [
            'user_type', 'passport_photo_url', 'passport_photo', 'live_photo_url',
            'profile_photo_url', 'profile_photo', 'avatar_url', 'avatar',
            'photo_url', 'photo', 'picture_url', 'image_url',
            // Gate fields: explicit nulls in a partial payload must not
            // wipe the flags keeping NIN/payment/2FA gates on screen.
            'identity_document_type', 'identity_verified', 'nin',
            'nin_verified', 'registration_payment_required',
            'totp_enabled', 'two_factor_enabled',
          ].forEach((field) => {
            if ((nextUser[field] == null || nextUser[field] === '') && current[field]) {
              nextUser[field] = current[field];
            }
          });
        }
      } catch {
        nextUser = user;
      }
      await saveSecureValue(SECURE_RECORDS.user, JSON.stringify(nextUser));
    });
  },

  getUser: () => serialize(async () => {
    const serializedUser = await readSecureValue(
      SECURE_RECORDS.user,
      (value) => Boolean(parseStoredObject(value))
    );
    return parseStoredObject(serializedUser);
  }),

  saveImpersonationSession: async (sessionData) => {
    if (!sessionData) {
      throw new Error('An original administrator session is required.');
    }

    const saved = await serialize(() => saveSecureValue(
      SECURE_RECORDS.impersonation, JSON.stringify(sessionData)
    ));

    if (!saved) {
      throw new Error(
        'Could not securely preserve the original administrator session.'
      );
    }

    return true;
  },

  getImpersonationSession: () => serialize(async () => {
    const serializedSession = await readSecureValue(
      SECURE_RECORDS.impersonation,
      (value) => Boolean(parseStoredObject(value))
    );
    return parseStoredObject(serializedSession);
  }),

  clearImpersonationSession: async () => {
    await serialize(() => clearSecureRecord(SECURE_RECORDS.impersonation));
  },

  clearAll: () => serialize(async () => {
    await Promise.allSettled(Object.values(SECURE_RECORDS).map(clearSecureRecord));
    await storageService.clearCsrfToken();
    // Cached dashboards and restored navigation belong to the signed-out
    // account; they must not remain on a shared device for the next login.
    try {
      const keys = await AsyncStorage.getAllKeys();
      const stale = keys.filter(
        (key) =>
          key.startsWith('rentalhub.dashboardSnapshot.') ||
          key.startsWith('rentalhub.pendingGate.') ||
          key.startsWith('rentalhub.navState.')
      );
      if (stale.length) await AsyncStorage.multiRemove(stale);
    } catch {
      // Best-effort cleanup only.
    }
    legacyUserMigrationComplete = false;
  }),

  setItem: async (key, value) => {
    try {
      await AsyncStorage.setItem(key, value);
    } catch (error) {
      // Non-sensitive preference storage failure.
    }
  },

  getItem: async (key) => {
    try {
      return await AsyncStorage.getItem(key);
    } catch (error) {
      return null;
    }
  },

  // CSRF double-submit token (safe in AsyncStorage — worthless without the
  // session cookie). Must be attached to state-changing requests once the app
  // holds the cookie-based session set by login/refresh. Never throws.
  setCsrfToken: async (token) => {
    if (!token) return false;
    try {
      await AsyncStorage.setItem(CSRF_STORAGE_KEY, String(token));
      return true;
    } catch (error) {
      return false;
    }
  },

  getCsrfToken: async () => {
    try {
      return await AsyncStorage.getItem(CSRF_STORAGE_KEY);
    } catch (error) {
      return null;
    }
  },

  clearCsrfToken: async () => {
    try {
      await AsyncStorage.removeItem(CSRF_STORAGE_KEY);
    } catch (error) {
      // Best-effort cleanup.
    }
  },
};
