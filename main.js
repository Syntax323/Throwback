// Runs inside the page so sidebar clicks can use YouTube's own page switching.
document.addEventListener('tb-go', (e) => {
  const { href, browseId } = JSON.parse(e.detail);
  const before = location.href;
  if (new URL(href, location.origin).href === before) { scrollTo(0, 0); return; }
  try {
    document.querySelector('ytd-app').dispatchEvent(new CustomEvent('yt-navigate', {
      bubbles: true, composed: true,
      detail: { endpoint: {
        commandMetadata: { webCommandMetadata: { url: href, webPageType: 'WEB_PAGE_TYPE_BROWSE', rootVe: 3854 } },
        browseEndpoint: { browseId },
      } },
    }));
  } catch { /* fall through to a normal load */ }
  setTimeout(() => { if (location.href === before) location.href = href; }, 1200);
});
