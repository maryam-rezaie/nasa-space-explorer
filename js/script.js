// Page elements
const startInput = document.getElementById('startDate');
const endInput = document.getElementById('endDate');
const getImagesButton = document.getElementById('getImagesButton');
const gallery = document.getElementById('gallery');
const statusMessage = document.getElementById('statusMessage');

// Modal elements
const modal = document.getElementById('imageModal');
const closeModalButton = document.getElementById('closeModalButton');
const modalMedia = document.getElementById('modalMedia');
const modalDate = document.getElementById('modalDate');
const modalTitle = document.getElementById('modalTitle');
const modalExplanation = document.getElementById('modalExplanation');
const modalLink = document.getElementById('modalLink');

// dateRange.js sets the allowed dates and gives the inputs a default range.
setupDateInputs(startInput, endInput);

// DEMO_KEY works for testing, but it has a low request limit.
// Replace it with your own free NASA API key before submitting the project.
const NASA_API_KEY = 'DEMO_KEY';
const APOD_ENDPOINT = 'https://api.nasa.gov/planetary/apod';
const DEFAULT_BUTTON_TEXT = 'Explore space';

let lastFocusedElement = null;

getImagesButton.addEventListener('click', loadSpaceImages);
closeModalButton.addEventListener('click', closeModal);

modal.addEventListener('click', (event) => {
  if (event.target.matches('[data-close-modal]')) {
    closeModal();
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !modal.hidden) {
    closeModal();
  }
});

async function loadSpaceImages() {
  const startDate = startInput.value;
  const endDate = endInput.value;

  if (!startDate || !endDate) {
    showError('Please choose both a start date and an end date.');
    return;
  }

  if (startDate > endDate) {
    showError('The start date must come before the end date.');
    return;
  }

  setLoadingState(true);

  const requestUrl = `${APOD_ENDPOINT}?api_key=${encodeURIComponent(NASA_API_KEY)}&start_date=${startDate}&end_date=${endDate}&thumbs=true`;

  try {
    const response = await fetch(requestUrl);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data?.error?.message || 'NASA could not complete this request.');
    }

    const items = Array.isArray(data) ? data : [data];
    renderGallery(items);

    const resultWord = items.length === 1 ? 'result' : 'results';
    statusMessage.textContent = `${items.length} ${resultWord} from ${formatShortDate(startDate)} to ${formatShortDate(endDate)}`;
    statusMessage.classList.remove('error');
  } catch (error) {
    gallery.innerHTML = `
      <div class="placeholder">
        <div class="placeholder-symbol" aria-hidden="true">!</div>
        <h3>Mission interrupted</h3>
        <p>We could not load NASA’s images right now. Please try again in a moment.</p>
      </div>`;
    showError(error.message);
  } finally {
    setLoadingState(false);
  }
}

function setLoadingState(isLoading) {
  getImagesButton.disabled = isLoading;
  getImagesButton.textContent = isLoading ? 'Loading…' : DEFAULT_BUTTON_TEXT;

  if (isLoading) {
    statusMessage.textContent = 'Loading space photos…';
    statusMessage.classList.remove('error');
    gallery.innerHTML = `
      <div class="placeholder">
        <div class="loading-spinner" aria-hidden="true"></div>
        <h3>Contacting NASA</h3>
        <p>Your space photos are on the way.</p>
      </div>`;
  }
}

function renderGallery(items) {
  gallery.innerHTML = '';

  // NASA returns the oldest result first. Reverse the copy so the newest appears first.
  [...items].reverse().forEach((item) => {
    const card = document.createElement('article');
    card.className = 'gallery-item';
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', `Open details for ${item.title}`);

    const previewUrl = getPreviewUrl(item);
    const mediaBadge = item.media_type === 'video'
      ? '<span class="media-badge">Video</span>'
      : '';

    card.innerHTML = `
      <div class="gallery-media">
        <img
          src="${escapeAttribute(previewUrl)}"
          alt="${escapeAttribute(item.title)}"
          loading="lazy"
        />
        ${mediaBadge}
      </div>
      <div class="gallery-copy">
        <p class="gallery-date">${formatDate(item.date)}</p>
        <h3 class="gallery-title">${escapeHtml(item.title)}</h3>
      </div>`;

    card.addEventListener('click', () => openModal(item, card));
    card.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openModal(item, card);
      }
    });

    gallery.appendChild(card);
  });
}

function openModal(item, triggerElement) {
  lastFocusedElement = triggerElement;

  modalDate.textContent = formatDate(item.date);
  modalTitle.textContent = item.title;
  modalExplanation.textContent = item.explanation || 'No explanation is available for this item.';
  modalLink.href = item.hdurl || item.url;
  modalMedia.innerHTML = '';

  if (item.media_type === 'video') {
    const iframe = document.createElement('iframe');
    iframe.src = item.url;
    iframe.title = item.title;
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
    iframe.allowFullscreen = true;
    modalMedia.appendChild(iframe);
  } else {
    const image = document.createElement('img');
    image.src = item.hdurl || item.url;
    image.alt = item.title;
    modalMedia.appendChild(image);
  }

  modal.hidden = false;
  document.body.classList.add('modal-open');
  closeModalButton.focus();
}

function closeModal() {
  modal.hidden = true;
  document.body.classList.remove('modal-open');
  modalMedia.innerHTML = '';

  if (lastFocusedElement) {
    lastFocusedElement.focus();
  }
}

function getPreviewUrl(item) {
  if (item.media_type === 'image') {
    return item.url;
  }

  if (item.thumbnail_url) {
    return item.thumbnail_url;
  }

  // Fallback for a video that does not include a thumbnail.
  return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="900" height="560">
      <defs>
        <linearGradient id="space" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#031226"/>
          <stop offset="1" stop-color="#0b3d91"/>
        </linearGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#space)"/>
      <circle cx="450" cy="250" r="58" fill="#e6302a"/>
      <path d="M435 218 L435 282 L486 250 Z" fill="white"/>
      <text x="450" y="355" text-anchor="middle" fill="#dcecff" font-family="Arial" font-size="28">NASA Video</text>
    </svg>`);
}

function formatDate(dateString) {
  const date = new Date(`${dateString}T00:00:00`);
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  }).format(date);
}

function formatShortDate(dateString) {
  const date = new Date(`${dateString}T00:00:00`);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  }).format(date);
}

function showError(message) {
  statusMessage.textContent = message;
  statusMessage.classList.add('error');
}

function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function escapeAttribute(value = '') {
  return escapeHtml(String(value));
}
