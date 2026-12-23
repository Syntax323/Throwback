// [key, label, default]. Defaults must match DEFAULTS in content.js.
const GROUPS = {
  'Old look': [
    ['font', 'Same font for titles', true],
    ['search', 'Plain search bar', true],
    ['sidebar', 'Simple sidebar with playlists', true],
    ['red', 'Classic red (#F00)', true],
    ['center', 'Center video when the side is empty', true],
    ['create', 'Create is just a plus', true],
    ['meta', '"1.6M views • 1 day ago"', true],
  ],
  'Hide': [
    ['mic', 'Microphone button', true],
    ['notifications', 'Notifications bell', true],
    ['ai', 'AI features', true],
    ['customfeed', '"Custom feed" button', true],
    ['shorts', 'Shorts', true],
    ['gaps', 'Blank spots left by blocked ads', true],
    ['mixes', 'Mixes', true],
    ['related', 'Recommendations beside videos', true],
    ['endscreen', 'End screen suggestions', true],
    ['endcards', 'End screen cards', true],
    ['annotations', 'Annotations and info cards', true],
    ['merch', 'Merch, tickets, offers', true],
    ['fundraiser', 'Fundraisers', true],
    ['autoplay', 'Turn off autoplay', true],
    ['shelves', 'Extra shelves on Home', false],
    ['homefeed', 'Home feed', false],
    ['comments', 'Comments', false],
    ['chat', 'Live chat', false],
  ],
};
const all = Object.values(GROUPS).flat();
chrome.storage.sync.get(Object.fromEntries(all.map(([k, , d]) => [k, d]))).then((cfg) => {
  const list = document.getElementById('list');
  for (const [name, items] of Object.entries(GROUPS)) {
    const h = document.createElement('h2');
    h.textContent = name;
    list.append(h);
    for (const [key, text] of items) {
      const row = document.createElement('label');
      const box = Object.assign(document.createElement('input'), { type: 'checkbox', checked: cfg[key] });
      box.addEventListener('change', () => chrome.storage.sync.set({ [key]: box.checked }));
      row.append(text, box);
      list.append(row);
    }
  }
});
