(() => {
  const capture = window.bookshelfCapture;
  if (!capture?.total) return;

  const book = document.querySelector('.captured-book');
  const shelf = document.querySelector('#bookshelf');
  const reader = document.querySelector('#captured-reader');
  const image = reader.querySelector('img');
  const viewport = reader.querySelector('.page-view');
  const previous = reader.querySelector('[data-previous]');
  const next = reader.querySelector('[data-next]');
  const zoom = reader.querySelector('[data-zoom]');
  const jump = reader.querySelector('form');
  const field = jump.querySelector('input');
  const total = capture.total;
  const key = 'angels-demons.capture.v1';
  let current = 1;
  let visited = new Set();
  let last = 0;

  const valid = number => Number.isInteger(number) && number >= 1 && number <= total;
  const route = page => page ? '#angels-demons/' + page : '#angels-demons';
  const picture = page => '/angels-demons/pages/' + String(page).padStart(4, '0') + '.jpg';

  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (valid(saved?.last)) last = saved.last;
    if (Array.isArray(saved?.visited)) visited = new Set(saved.visited.filter(valid));
  } catch {}

  function updateCard() {
    book.querySelector('.n').textContent = visited.size;
    book.querySelector('.bar i').style.width = (visited.size / total * 100) + '%';
    book.querySelector('.where').textContent = last ? 'Last opened screen ' + last + '.' : 'Not started yet.';
    book.querySelector('.go span').textContent = last ? 'Continue · Screen ' + last : 'Start reading';
    for (const link of book.querySelectorAll('a')) link.href = route(last);
  }

  function openPage(page, updateUrl) {
    if (!valid(page)) return;
    const opening = reader.hidden;
    current = page;
    last = page;
    visited.add(page);
    try {
      localStorage.setItem(key, JSON.stringify({ last, visited: [...visited] }));
    } catch {}

    shelf.hidden = true;
    reader.hidden = false;
    viewport.toggleAttribute('data-cover', page === 1);
    if (page === 1) {
      viewport.removeAttribute('data-zoom');
      zoom.setAttribute('aria-pressed', 'false');
      zoom.textContent = 'Zoom in';
    }
    zoom.disabled = page === 1;
    viewport.scrollTo(0, 0);
    image.src = page === 1 ? '/angels-demons/cover.jpg' : picture(page);
    image.alt = page === 1 ? 'Book cover' : 'Kindle screenshot ' + page + ' of ' + total;
    reader.querySelector('[data-position]').textContent = 'Screen ' + page + ' of ' + total;
    field.value = page;
    previous.disabled = page === 1;
    next.disabled = page === total;
    if (updateUrl) history.replaceState(null, '', route(page));
    if (opening) reader.querySelector('h1').focus();
    window.scrollTo(0, 0);
    updateCard();
  }

  function syncRoute() {
    const match = /^#angels-demons(?:\/(\d+))?$/.exec(location.hash);
    if (match) {
      const requested = Number(match[1]);
      openPage(valid(requested) ? requested : last || 1);
      return;
    }

    const returning = !reader.hidden;
    reader.hidden = true;
    shelf.hidden = false;
    updateCard();
    if (returning) book.querySelector('.go').focus();
  }

  book.querySelector('[data-total]').textContent = total;
  field.max = total;
  previous.addEventListener('click', () => openPage(current - 1, true));
  next.addEventListener('click', () => openPage(current + 1, true));
  zoom.addEventListener('click', () => {
    const enlarged = viewport.toggleAttribute('data-zoom');
    zoom.setAttribute('aria-pressed', String(enlarged));
    zoom.textContent = enlarged ? 'Fit to width' : 'Zoom in';
    viewport.scrollTo(0, 0);
  });
  jump.addEventListener('submit', event => {
    event.preventDefault();
    openPage(field.valueAsNumber, true);
  });
  window.addEventListener('hashchange', syncRoute);
  window.addEventListener('keydown', event => {
    if (reader.hidden || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        event.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (viewport.hasAttribute('data-zoom') && viewport.contains(event.target)) return;
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (move) {
      event.preventDefault();
      openPage(current + move, true);
    }
  });
  syncRoute();

  if ('serviceWorker' in navigator && 'caches' in window) {
    navigator.serviceWorker.register('/sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then(enableOfflineDownload)
      .catch(() => {});
  }

  async function enableOfflineDownload() {
    const panel = reader.querySelector('.offline-controls');
    const button = panel.querySelector('[data-save-offline]');
    const status = panel.querySelector('[data-offline-status]');
    const cache = await caches.open('books-angels-demons-v1');
    const urls = Array.from({ length: total }, (_, i) => new URL(picture(i + 1), location.origin).href);
    const missingPages = async () => {
      const saved = new Set((await cache.keys()).map(request => request.url));
      return urls.filter(url => !saved.has(url));
    };

    function showSaved() {
      button.disabled = true;
      button.textContent = 'Available offline';
      status.textContent = 'All ' + total + ' screens are saved on this device.';
    }

    if ((await missingPages()).length === 0) showSaved();
    panel.hidden = false;
    button.addEventListener('click', async () => {
      button.disabled = true;
      status.textContent = 'Checking saved screens…';
      try {
        const remaining = await missingPages();
        let done = total - remaining.length;
        while (remaining.length) {
          const batch = remaining.splice(0, 8);
          await cache.addAll(batch);
          done += batch.length;
          status.textContent = 'Saved ' + done + ' of ' + total + ' screens…';
        }
        showSaved();
      } catch {
        button.disabled = false;
        status.textContent = 'Download interrupted. Try again to save the remaining screens.';
      }
    });
  }
})();
