import { createInitialDemoData } from './demoData.js';

const STORAGE_KEY = 'smartfarm_demo_state_v1';
const SIGNED_OUT_KEY = 'smartfarm_demo_signed_out';

export function loadDemoState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.user && Array.isArray(parsed.fields)) {
        return parsed;
      }
    }
  } catch {
    // Re-seed if stored JSON is corrupted
  }

  const initial = createInitialDemoData();
  saveDemoState(initial);
  return initial;
}

export function saveDemoState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // If localStorage approaches quota, trim oldest moisture readings while keeping recent 14 days
    if (state?.moistureReadings?.length > 1400) {
      const trimmed = {
        ...state,
        moistureReadings: state.moistureReadings.slice(-1400),
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
      } catch {
        // Ignore storage errors gracefully
      }
    }
  }
}

export function resetDemoState() {
  const fresh = createInitialDemoData();
  saveDemoState(fresh);
  return fresh;
}

export function isDemoSignedOut() {
  return localStorage.getItem(SIGNED_OUT_KEY) === 'true';
}

export function setDemoSignedOut(flag) {
  if (flag) {
    localStorage.setItem(SIGNED_OUT_KEY, 'true');
  } else {
    localStorage.removeItem(SIGNED_OUT_KEY);
  }
}

export function emitDemoStateChange() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('smartfarm:state-updated'));
  }
}
