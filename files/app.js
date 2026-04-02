// ============================================================
//  WANDERLUST — Frontend App Logic
// ============================================================

let allPosts = [];
let activeFilter = 'all';
let selectedFile = null;

document.addEventListener('DOMContentLoaded', () => {
  if (!isConfigured) {
    document.getElementById('configBanner').style.display = 'flex';
    renderMockPosts();
  } else {
    loadPosts();
  }
});

function renderMockPosts() {
  const demo = [
    { id: 'demo1', title: 'Santorini, Greece', region: 'Europe', caption: 'White-washed buildings cascading down volcanic cliffs, with sunsets that paint the Aegean Sea in shades of gold and amber.', imageUrl: '', emoji: '🏛️', date: '2024-03-15' },
    { id: 'demo2', title: 'Kyoto, Japan', region: 'Asia', caption: 'Ancient temples shrouded in morning mist, bamboo groves whispering in the breeze, and cherry blossoms painting the streets pink.', imageUrl: '', emoji: '⛩️', date: '2024-02-20' },
    { id: 'demo3', title: 'Machu Picchu, Peru', region: 'Americas', caption: 'Lost city of the Incas perched high in the Andes. The misty mountains and ancient stonework create an atmosphere of mystery.', imageUrl: '', emoji: '🏔️', date: '2024-01-08' },
  ];
  allPosts = demo;
  renderGrid(demo);
}

async function loadPosts() {
  setLoading(true);
  try {
    const res = await fetch(`${CONFIG.API_URL}/posts`);
    if (!res.ok) throw new Error('Failed to fetch posts');
    const data = await res.json();
    allPosts = data.items || [];
    renderGrid(filterByRegion(allPosts, activeFilter));
  } catch (err) {
    showToast('Could not load posts. Check your API URL.', 'error');
    console.error(err);
  } finally {
    setLoading(false);
  }
}

function renderGrid(posts) {
  const grid = document.getElementById('grid');
  if (!posts.length) {
    grid.innerHTML = `<div class="empty"><div class="empty-icon">🗺️</div><h3>No places found</h3><p>Try a different filter or add the first place!</p></div>`;
    return;
  }
  grid.innerHTML = posts.map(p => cardHTML(p)).join('');
}

function cardHTML(p) {
  const imgPart = p.imageUrl
    ? `<img class="card-img" src="${p.imageUrl}" alt="${escapeHtml(p.title)}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'"><div class="card-img-placeholder" style="display:none">${p.emoji || '🌍'}</div>`
    : `<div class="card-img-placeholder">${p.emoji || '🌍'}</div>`;
  const dateStr = p.date ? new Date(p.date).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' }) : '';
  const deleteBtn = isConfigured ? `<button class="card-delete" onclick="deletePost('${p.id}', event)">🗑 Delete</button>` : '';
  return `<div class="card" onclick="openDetail('${p.id}')">${imgPart}<div class="card-body"><div class="card-tag">${p.region || 'World'}</div><div class="card-title">${escapeHtml(p.title)}</div><div class="card-caption">${escapeHtml(p.caption)}</div></div><div class="card-footer"><span class="card-date">${dateStr}</span>${deleteBtn}</div></div>`;
}

// ── DETAIL VIEW ───────────────────────────────────────────────

function openDetail(id) {
  const p = allPosts.find(x => x.id === id);
  if (!p) return;

  const overlay = document.getElementById('detailOverlay');
  overlay.classList.add('open');
  document.body.style.overflow = 'hidden';

  // Show spinner, hide content
  document.getElementById('detailContent').style.opacity = '0';
  document.getElementById('detailContent').style.transform = 'translateY(20px)';
  document.getElementById('detailSpinner').style.display = 'flex';

  // After 800ms fake load, reveal content
  setTimeout(() => {
    populateDetail(p);
    document.getElementById('detailSpinner').style.display = 'none';
    document.getElementById('detailContent').style.transition = 'opacity 0.4s ease, transform 0.4s ease';
    document.getElementById('detailContent').style.opacity = '1';
    document.getElementById('detailContent').style.transform = 'translateY(0)';
  }, 800);
}

function populateDetail(p) {
  const dateStr = p.date ? new Date(p.date).toLocaleDateString('en-IN', { day:'numeric', month:'long', year:'numeric' }) : '';
  document.getElementById('detailImg').innerHTML = p.imageUrl
    ? `<img src="${p.imageUrl}" alt="${escapeHtml(p.title)}" style="width:100%;max-height:420px;object-fit:cover;border-radius:12px;display:block;" onerror="this.outerHTML='<div class=detail-img-placeholder>${p.emoji||'🌍'}</div>'">`
    : `<div class="detail-img-placeholder">${p.emoji || '🌍'}</div>`;
  document.getElementById('detailRegion').textContent = p.region || 'World';
  document.getElementById('detailTitle').textContent = p.title;
  document.getElementById('detailCaption').textContent = p.caption;
  document.getElementById('detailDate').textContent = dateStr ? `📅 ${dateStr}` : '';
}

function closeDetail() {
  document.getElementById('detailOverlay').classList.remove('open');
  document.body.style.overflow = '';
}

function handleDetailOverlayClick(e) {
  if (e.target === document.getElementById('detailOverlay')) closeDetail();
}

// ── FILTERS ───────────────────────────────────────────────────

function filterPosts(region, btn) {
  activeFilter = region;
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderGrid(filterByRegion(allPosts, region));
}

function filterByRegion(posts, region) {
  return region === 'all' ? posts : posts.filter(p => p.region === region);
}

// ── ADD PLACE MODAL ───────────────────────────────────────────

function openModal() { document.getElementById('modalOverlay').classList.add('open'); }
function closeModal() { document.getElementById('modalOverlay').classList.remove('open'); resetForm(); }
function handleOverlayClick(e) { if (e.target === document.getElementById('modalOverlay')) closeModal(); }

function resetForm() {
  document.getElementById('placeName').value = '';
  document.getElementById('placeCaption').value = '';
  document.getElementById('placeRegion').value = 'Europe';
  document.getElementById('placeImg').value = '';
  document.getElementById('imgPreview').style.display = 'none';
  document.getElementById('imgPlaceholder').style.display = 'block';
  document.getElementById('submitBtn').disabled = false;
  selectedFile = null;
}

function previewImg(event) {
  const file = event.target.files[0];
  if (!file) return;
  resizeImage(file, 800).then(({ base64, dataUrl, contentType }) => {
    selectedFile = { base64, contentType, ext: file.name.split('.').pop().toLowerCase() };
    const img = document.getElementById('imgPreview');
    img.src = dataUrl;
    img.style.display = 'block';
    document.getElementById('imgPlaceholder').style.display = 'none';
  });
}

function resizeImage(file, maxWidth = 800) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let w = img.width, h = img.height;
        if (w > maxWidth) { h = Math.round(h * maxWidth / w); w = maxWidth; }
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.75);
        const base64 = dataUrl.split(',')[1];
        resolve({ base64, dataUrl, contentType: 'image/jpeg' });
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

async function submitPost() {
  if (!isConfigured) { showToast('Configure AWS in config.js first!', 'error'); return; }
  const title = document.getElementById('placeName').value.trim();
  const caption = document.getElementById('placeCaption').value.trim();
  const region = document.getElementById('placeRegion').value;
  if (!title || !caption) { showToast('Please fill in name and caption.', 'error'); return; }

  const btn = document.getElementById('submitBtn');
  btn.disabled = true;
  btn.textContent = 'Publishing...';

  try {
    let imageUrl = '';
    if (selectedFile) {
      btn.textContent = 'Uploading image...';
      const res = await fetch(`${CONFIG.API_URL}/upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: selectedFile.base64, ext: selectedFile.ext, contentType: selectedFile.contentType }),
      });
      if (!res.ok) throw new Error(`Upload failed: ${res.status}`);
      const data = await res.json();
      imageUrl = data.imageUrl;
    }

    btn.textContent = 'Saving...';
    const res = await fetch(`${CONFIG.API_URL}/posts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, caption, region, imageUrl, date: new Date().toISOString() }),
    });
    if (!res.ok) throw new Error('Failed to save post');
    const saved = await res.json();
    allPosts.unshift(saved);
    renderGrid(filterByRegion(allPosts, activeFilter));
    closeModal();
    showToast('Place published! 🌍', 'success');
  } catch (err) {
    console.error(err);
    showToast('Error: ' + err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Publish Place';
  }
}

async function deletePost(id, event) {
  event.stopPropagation();
  if (!confirm('Delete this place?')) return;
  try {
    const res = await fetch(`${CONFIG.API_URL}/posts/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Delete failed');
    allPosts = allPosts.filter(p => p.id !== id);
    renderGrid(filterByRegion(allPosts, activeFilter));
    showToast('Place removed.', 'success');
  } catch (err) {
    showToast('Delete failed: ' + err.message, 'error');
  }
}

function showToast(msg, type = '') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `show ${type}`;
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.className = '', 3000);
}

function setLoading(on) {
  document.getElementById('loadingBar').style.width = on ? '70%' : '100%';
  if (!on) setTimeout(() => { document.getElementById('loadingBar').style.width = '0%'; }, 300);
}

function escapeHtml(str) {
  return String(str ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}