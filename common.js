// Shared helpers for index.html and admin.html.
(function () {
  const C = window.SNB_CONFIG || {};
  const ready = C.supabaseUrl && !C.supabaseUrl.includes('SUPABASE_URL') && window.supabase;
  const sb = ready ? window.supabase.createClient(C.supabaseUrl, C.supabaseKey, { auth: { persistSession: true } }) : null;

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = id => document.getElementById(id);
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  const DOM = { '1': 'Legal and ethical', '2': 'Professional practice', '3': 'Teamwork and delegation', '4': 'Professional development' };
  const SUB = { '1.1': 'Accountability and legal obligations', '1.2': 'Ethical practice', '1.3': 'Culturally appropriate care', '2.1': 'Quality improvement', '2.2': 'Health promotion', '2.3': 'Safe environment', '2.4': 'Critical thinking', '2.5': 'Nutrition and fluids', '2.6': 'Communication', '2.7': 'Medical emergencies', '2.8': 'End of life care', '2.9': 'Mental health', '2.10': 'Respiratory care', '2.11': 'Elimination', '2.12': 'Assessment', '2.13': 'Pre- and post-op care', '2.14': 'Wound care', '2.15': 'Diabetes care', '2.16': 'Safety and comfort', '2.17': 'Infection control', '2.18': 'Medication', '2.19': 'Elder care', '2.20': 'Mobility', '3.1': 'Collaboration', '3.2': 'Delegation and supervision', '4.1': 'Currency of practice' };
  const nice = e => {
    const m = (e && (e.message || e.error_description)) || String(e || 'Something went wrong.');
    if (/Invalid login credentials/i.test(m)) return 'That email and password do not match an account.';
    if (/already registered/i.test(m)) return 'There is already an account with this email. Sign in instead.';
    if (/Password should be/i.test(m)) return 'Please use a password of at least 8 characters.';
    if (/rate limit/i.test(m)) return 'Too many attempts. Please wait a few minutes and try again.';
    if (/Failed to fetch|NetworkError/i.test(m)) return 'The server could not be reached. Please check your connection and try again.';
    return m;
  };
  window.SNB = { C, sb, esc, $, store, DOM, SUB, nice };
})();
