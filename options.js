import { findPlaceId } from './google.js';

const $ = id => document.getElementById(id);

async function show() {
  const { googleKey, googleUse, googleAuto } = await chrome.storage.local.get(['googleKey', 'googleUse', 'googleAuto']);
  $('key').placeholder = googleKey ? 'A key is saved. Paste a new one to replace it.' : 'Paste your key';
  $('remove').hidden = !googleKey;
  $('auto').checked = !!googleAuto;
  $('used').textContent = googleUse ? `Used in ${googleUse.month}: ${googleUse.used} of 1,000 free lookups in this browser.` : '';
}

$('form').addEventListener('submit', async e => {
  e.preventDefault();
  const key = $('key').value.trim();
  $('status').textContent = 'Checking…';
  try {
    await findPlaceId({ name: 'Tokyo Tower', lat: 35.6586, lng: 139.7454 }, key); // the free kind of lookup
    await chrome.storage.local.set({ googleKey: key });
    $('key').value = '';
    $('status').textContent = 'The key works and is saved. Reload any open Tabelog pages.';
  } catch (err) {
    $('status').textContent = `Not saved. Google says: ${err.message}`;
  }
  show();
});

$('auto').addEventListener('change', () => chrome.storage.local.set({ googleAuto: $('auto').checked }));

$('remove').addEventListener('click', async () => {
  await chrome.storage.local.remove('googleKey');
  $('status').textContent = 'Key removed.';
  show();
});

show();
