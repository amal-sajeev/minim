const DEFAULTS = {
  enabled: true,
  showChannel: true,
  showDuration: true,
  showViews: true,
  showAge: true,
  showBadges: true,
};

const IDS = Object.keys(DEFAULTS);

function applyMasterState(enabled) {
  document.getElementById('field-rows').querySelectorAll('.row').forEach(row => {
    row.classList.toggle('dimmed', !enabled);
  });
}

function showSaved() {
  const el = document.getElementById('saved');
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 1400);
}

function save() {
  const settings = {};
  IDS.forEach(id => { settings[id] = document.getElementById(id).checked; });
  chrome.storage.sync.set(settings, showSaved);
  applyMasterState(settings.enabled);
}

chrome.storage.sync.get(DEFAULTS, (settings) => {
  IDS.forEach(id => { document.getElementById(id).checked = settings[id]; });
  applyMasterState(settings.enabled);
});

IDS.forEach(id => {
  document.getElementById(id).addEventListener('change', save);
});
