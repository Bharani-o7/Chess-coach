// Board themes. New boards unlock as you earn badges (kept in cc-badges).
(function () {
  const THEMES = [
    { id: 'wood', name: 'Classic wood', light: '#ecd5ad', dark: '#a9784f', need: null },
    { id: 'green', name: 'Tournament green', light: '#eeeed2', dark: '#769656', need: 'first' },
    { id: 'ocean', name: 'Ocean', light: '#dee3e6', dark: '#8ca2ad', need: 'win' },
    { id: 'marble', name: 'Marble', light: '#ebe7e1', dark: '#9d978f', need: 'mate' },
    { id: 'night', name: 'Purple night', light: '#e4d9f3', dark: '#8b6cb8', need: 's3' },
    { id: 'coral', name: 'Coral', light: '#f6dccb', dark: '#cf7d5f', need: 'clean' },
    { id: 'ice', name: 'Ice', light: '#eef6fb', dark: '#9cc3d9', need: 'daily1' },
    { id: 'gold', name: 'Champion gold', light: '#f5e7bd', dark: '#c19a3c', need: 'hard' },
    { id: 'ebony', name: 'Ebony', light: '#d9c7a8', dark: '#5b4434', need: 's10' }
  ];
  const earned = () => { try { return JSON.parse(localStorage.getItem('cc-badges') || '{}') || {}; } catch (e) { return {}; } };
  const unlocked = t => !t.need || !!earned()[t.need];
  const current = () => { const id = localStorage.getItem('cc-board'); const t = THEMES.find(x => x.id === id); return t && unlocked(t) ? t : THEMES[0]; };
  function apply(t = current()) { const r = document.documentElement.style; r.setProperty('--light', t.light); r.setProperty('--dark', t.dark); }
  function choose(id) { const t = THEMES.find(x => x.id === id); if (!t || !unlocked(t)) return false; try { localStorage.setItem('cc-board', id); } catch (e) {} apply(t); window.CCAccount?.changed?.(); return true; }
  apply();
  addEventListener('cc-synced', () => apply());
  addEventListener('storage', e => { if (e.key === 'cc-board' || e.key === 'cc-badges') apply(); });
  window.CCThemes = { list: THEMES, unlocked, current, apply, choose };
})();
