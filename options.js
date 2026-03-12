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
  document.getElementById('field-group').querySelectorAll('.toggle-row').forEach(row => {
    row.classList.toggle('disabled-by-master', !enabled);
  });
}

function showSaved() {
  const el = document.getElementById('save-status');
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 1800);
}

function save() {
  const settings = {};
  IDS.forEach(id => {
    settings[id] = document.getElementById(id).checked;
  });
  chrome.storage.sync.set(settings, showSaved);
  applyMasterState(settings.enabled);
}

// Load saved settings on open
chrome.storage.sync.get(DEFAULTS, (settings) => {
  IDS.forEach(id => {
    document.getElementById(id).checked = settings[id];
  });
  applyMasterState(settings.enabled);
});

// Save on every change
IDS.forEach(id => {
  document.getElementById(id).addEventListener('change', save);
});
