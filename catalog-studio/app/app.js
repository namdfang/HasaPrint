// Catalog Studio UI — vanilla JS, nói chuyện với server.mjs.
const $ = (sel, el = document) => el.querySelector(sel);
const form = $('#form');
const state = { meta: { categories: [], icons: [], models: [] }, products: [], slug: null, saved: '', chips: {}, badges: [] };

async function api(method, url, body, headers = {}) {
  const res = await fetch(url, {
    method,
    headers: body instanceof Blob ? headers : { 'content-type': 'application/json', ...headers },
    body: body === undefined ? undefined : body instanceof Blob ? body : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

function setStatus(text, kind = '') {
  const el = $('#status');
  el.textContent = text;
  el.className = `status ${kind}`;
}

function setBusy(text) {
  $('#overlay').classList.toggle('hidden', !text);
  $('#overlayText').textContent = text || '';
  for (const id of ['saveBtn', 'aiEdit', 'aiFill', 'deleteBtn']) $(`#${id}`).disabled = !!text;
}

// ---------- Danh sách ----------
function renderList() {
  const list = $('#productList');
  list.replaceChildren(
    ...state.products.map((p) => {
      const item = document.createElement('div');
      item.className = `item${p.slug === state.slug ? ' active' : ''}`;
      const img = document.createElement('img');
      if (p.thumb) img.src = p.thumb;
      const name = document.createElement('span');
      name.textContent = p.title || p.slug;
      item.append(img, name);
      if (p.busy) item.append(Object.assign(document.createElement('i'), { className: 'dot', title: 'Đang xử lý' }));
      item.onclick = () => select(p.slug);
      return item;
    }),
  );
}

async function loadList() {
  state.products = await api('GET', '/api/products');
  renderList();
}

// ---------- Chips (màu, size) ----------
function chipsField(el) {
  const field = el.dataset.field;
  const input = document.createElement('input');
  input.placeholder = field === 'colors' ? 'Black, White…' : 'S, M, L…';
  const values = [];
  const render = () => {
    el.replaceChildren(
      ...values.map((v, i) => {
        const chip = document.createElement('span');
        chip.className = 'chip';
        chip.textContent = v;
        const x = document.createElement('button');
        x.type = 'button';
        x.textContent = '×';
        x.onclick = () => {
          values.splice(i, 1);
          render();
          onChange();
        };
        chip.append(x);
        return chip;
      }),
      input,
    );
  };
  const add = (text) => {
    for (const v of text.split(',').map((s) => s.trim()).filter(Boolean)) if (!values.includes(v)) values.push(v);
    input.value = '';
    render();
    onChange();
    input.focus();
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      if (input.value.trim()) add(input.value);
    } else if (e.key === 'Backspace' && !input.value && values.length) {
      values.pop();
      render();
      onChange();
    }
  });
  input.addEventListener('blur', () => input.value.trim() && add(input.value));
  el.addEventListener('click', () => input.focus());
  const onChange = () => {
    if (field === 'sizes') renderPriceGrid();
    updateDerived();
  };
  render();
  return {
    get: () => [...values],
    set: (arr) => {
      values.splice(0, values.length, ...(arr || []));
      render();
    },
  };
}

function renderPriceGrid(priceBySize) {
  const current = priceBySize || readPriceGrid();
  const sizes = state.chips.sizes.get();
  const grid = $('#priceBySize');
  if (sizes.length < 2) return grid.replaceChildren();
  grid.replaceChildren(
    ...sizes.map((size) => {
      const label = document.createElement('label');
      label.textContent = size;
      const input = document.createElement('input');
      input.type = 'number';
      input.step = '0.01';
      input.min = '0';
      input.dataset.size = size;
      input.placeholder = form.price.value || 'mặc định';
      if (current[size] !== undefined) input.value = current[size];
      input.oninput = updateDerived;
      label.append(input);
      return label;
    }),
  );
}

function readPriceGrid() {
  const out = {};
  for (const input of document.querySelectorAll('#priceBySize input')) if (input.value !== '') out[input.dataset.size] = Number(input.value);
  return out;
}

// ---------- Thẻ ----------
function renderBadges(badges) {
  state.badges = badges.map((b) => ({ ...b }));
  const wrap = $('#badges');
  wrap.replaceChildren(
    ...state.badges.map((b, i) => {
      const row = document.createElement('div');
      row.className = 'badge-row';
      const pick = document.createElement('div');
      pick.className = 'icon-pick';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'icon-btn';
      btn.title = b.icon;
      btn.innerHTML = `<img src="/icons/${encodeURIComponent(b.icon)}" alt="">`;
      const isAuto = i === 2;
      btn.disabled = isAuto;
      btn.onclick = () => {
        document.querySelectorAll('.icon-menu').forEach((m) => m.remove());
        const menu = document.createElement('div');
        menu.className = 'icon-menu';
        for (const name of state.meta.icons) {
          const opt = document.createElement('button');
          opt.type = 'button';
          opt.title = name;
          opt.className = name === b.icon ? 'on' : '';
          opt.innerHTML = `<img src="/icons/${name}" alt="">`;
          opt.onclick = (e) => {
            e.stopPropagation();
            state.badges[i].icon = name;
            menu.remove();
            renderBadges(readBadges());
            updateDerived();
          };
          menu.append(opt);
        }
        pick.append(menu);
        setTimeout(() => document.addEventListener('click', () => menu.remove(), { once: true }));
      };
      pick.append(btn);
      const lines = document.createElement('div');
      lines.className = 'badge-lines';
      for (const key of ['line1', 'line2']) {
        const input = document.createElement('input');
        input.value = b[key] || '';
        input.placeholder = key === 'line1' ? 'DÒNG 1 (đậm)' : 'DÒNG 2';
        input.maxLength = key === 'line1' ? 18 : 22;
        input.disabled = isAuto;
        input.dataset.badge = i;
        input.dataset.key = key;
        input.oninput = updateDerived;
        lines.append(input);
      }
      row.append(pick, lines);
      return row;
    }),
  );
}

function productionBadge() {
  const a = Number(form.prodMin.value) || 0;
  const b = Number(form.prodMax.value) || a;
  return { icon: 'Clock', line1: a === b ? `${a} DAY${a === 1 ? '' : 'S'}` : `${a}–${b} DAYS`, line2: 'PRODUCTION' };
}

function readBadges() {
  const badges = state.badges.map((b) => ({ ...b }));
  for (const input of document.querySelectorAll('#badges input')) badges[input.dataset.badge][input.dataset.key] = input.value.toUpperCase().trim();
  badges[2] = productionBadge();
  return badges;
}

// ---------- Form ↔ spec ----------
function fillForm(spec) {
  form.title.value = spec.title || '';
  form.category.value = spec.category || '';
  form.madeIn.value = spec.madeIn || 'US';
  state.chips.colors.set(spec.colors);
  state.chips.sizes.set(spec.sizes);
  form.price.value = spec.price ?? '';
  renderPriceGrid(spec.priceBySize || {});
  [form.prodMin.value, form.prodMax.value] = spec.productionTime || ['', ''];
  [form.shipMin.value, form.shipMax.value] = spec.shippingTime || ['', ''];
  const badges = [...(spec.badges || [])];
  while (badges.length < 3) badges.push({ icon: 'Stack', line1: '', line2: '' });
  renderBadges(badges.slice(0, 3));
  form.scale.value = spec.layout?.scale ?? 1;
  form.offsetX.value = spec.layout?.offsetX ?? 0;
  form.offsetY.value = spec.layout?.offsetY ?? 0;
  form.rembgModel.value = spec.rembgModel || state.meta.models[0];
  for (const k of ['description', 'sizeGuide', 'printGuide', 'importantNotes', 'notes']) form[k].value = spec[k] || '';
  state.image = spec.image;
  updateDerived();
}

function readForm() {
  const num = (v) => (v === '' ? 0 : Number(v));
  const spec = {
    slug: state.slug,
    title: form.title.value.trim(),
    image: state.image,
    madeIn: form.madeIn.value,
    category: form.category.value.trim(),
    productionTime: [num(form.prodMin.value), num(form.prodMax.value || form.prodMin.value)],
    shippingTime: [num(form.shipMin.value), num(form.shipMax.value || form.shipMin.value)],
    colors: state.chips.colors.get(),
    sizes: state.chips.sizes.get(),
    price: num(form.price.value),
    badges: readBadges(),
    description: form.description.value.trim(),
    layout: { scale: Number(form.scale.value), offsetX: Number(form.offsetX.value), offsetY: Number(form.offsetY.value) },
    rembgModel: form.rembgModel.value,
  };
  const priceBySize = Object.fromEntries(Object.entries(readPriceGrid()).filter(([size, p]) => spec.sizes.includes(size) && p !== spec.price));
  if (Object.keys(priceBySize).length) spec.priceBySize = priceBySize;
  for (const k of ['sizeGuide', 'printGuide', 'importantNotes', 'notes']) if (form[k].value.trim()) spec[k] = form[k].value.trim();
  return spec;
}

function updateDerived() {
  const n = state.chips.colors.get().length * state.chips.sizes.get().length;
  $('#variantCount').value = n ? `${n} variant` : '—';
  $('#scaleOut').textContent = `${Math.round(form.scale.value * 100)}%`;
  $('#xOut').textContent = `${form.offsetX.value}px`;
  $('#yOut').textContent = `${form.offsetY.value}px`;
  const auto = document.querySelectorAll('#badges input[data-badge="2"]');
  if (auto.length) {
    const b = productionBadge();
    auto[0].value = b.line1;
    auto[1].value = b.line2;
  }
  if (state.slug) $('#dirtyText').textContent = JSON.stringify(readForm()) !== state.saved ? 'Chưa lưu' : '';
}

function showProduct(p) {
  const img = (name) => p.images.find((i) => i.name === name)?.url || '';
  $('#imgThumb').src = img('01-thumbnail.png');
  $('#imgClean').src = img('02-clean.png');
  $('#imgSource').src = p.sourceUrl || '';
}

async function select(slug) {
  state.slug = slug;
  renderList();
  const p = await api('GET', `/api/products/${slug}`);
  $('#emptyState').classList.add('hidden');
  $('#workspace').classList.remove('hidden');
  $('#panel').classList.remove('hidden');
  $('#aiLog').replaceChildren();
  fillForm(p.spec);
  state.saved = JSON.stringify(readForm());
  updateDerived();
  showProduct(p);
  setStatus(p.images.length ? '' : 'Chưa dựng ảnh — điền thông số rồi bấm "Lưu & dựng ảnh", hoặc bấm "Tự điền từ ảnh".');
  setBusy(p.busy ? (p.busy === 'ai' ? 'Claude đang xử lý…' : 'Đang dựng…') : '');
}

async function save() {
  if (!state.slug) return;
  const slug = state.slug;
  setBusy('Đang dựng ảnh…');
  try {
    const spec = readForm();
    const r = await api('PUT', `/api/products/${slug}`, spec);
    if (state.slug !== slug) return;
    state.saved = JSON.stringify(spec);
    showProduct(r.product);
    setStatus(r.ok ? 'Đã lưu và dựng ảnh.' : `Đã lưu nhưng chưa dựng được: ${r.error}`, r.ok ? 'ok' : 'err');
    updateDerived();
    loadList();
  } catch (e) {
    setStatus(e.message, 'err');
  } finally {
    setBusy('');
  }
}

function logAi(text, kind) {
  const el = document.createElement('div');
  el.className = `ai-msg ${kind || ''}`;
  el.textContent = text;
  $('#aiLog').prepend(el);
}

async function askClaude(mode) {
  const prompt = $('#aiPrompt').value.trim();
  if (mode === 'edit' && !prompt) return $('#aiPrompt').focus();
  const slug = state.slug;
  logAi(mode === 'fill' ? `Tự điền từ ảnh${prompt ? ` — ${prompt}` : ''}` : prompt, 'user');
  setBusy('Claude đang xử lý… (20–90 giây)');
  try {
    const r = await api('POST', `/api/products/${slug}/ai`, { mode, prompt, spec: readForm() });
    $('#aiPrompt').value = '';
    if (r.ai) logAi(r.ai.message, r.ai.ok ? '' : 'err');
    if (state.slug === slug) {
      fillForm(r.product.spec);
      state.saved = JSON.stringify(readForm());
      updateDerived();
      showProduct(r.product);
      setStatus(r.ok ? 'Claude đã sửa và dựng lại ảnh.' : `Chưa dựng được: ${r.error}`, r.ok ? 'ok' : 'err');
    }
    loadList();
  } catch (e) {
    logAi(e.message, 'err');
  } finally {
    setBusy('');
  }
}

async function upload(files) {
  let last;
  for (const file of files) {
    try {
      const p = await api('POST', '/api/products', file, { 'x-filename': encodeURIComponent(file.name) });
      last = p.slug;
    } catch (e) {
      alert(`${file.name}: ${e.message}`);
    }
  }
  await loadList();
  if (last) select(last);
}

// ---------- Khởi động ----------
(async () => {
  state.chips.colors = chipsField($('.chips[data-field="colors"]'));
  state.chips.sizes = chipsField($('.chips[data-field="sizes"]'));
  state.meta = await api('GET', '/api/meta');
  $('#categoryList').replaceChildren(...state.meta.categories.map((c) => Object.assign(document.createElement('option'), { value: c.name, label: c.parent })));
  $('#modelSelect').replaceChildren(...state.meta.models.map((m) => Object.assign(document.createElement('option'), { value: m, textContent: m })));

  form.addEventListener('input', updateDerived);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    save();
  });
  // Kéo thanh trượt / đổi model → dựng lại ngay
  for (const name of ['scale', 'offsetX', 'offsetY', 'rembgModel']) form[name].addEventListener('change', save);
  for (const btn of document.querySelectorAll('.presets button'))
    btn.onclick = () => {
      state.chips.sizes.set(btn.dataset.sizes.split(','));
      renderPriceGrid();
      updateDerived();
    };
  form.price.addEventListener('input', () => document.querySelectorAll('#priceBySize input').forEach((i) => (i.placeholder = form.price.value || 'mặc định')));
  $('#deleteBtn').onclick = async () => {
    if (!confirm('Xoá sản phẩm này khỏi Studio (spec, ảnh gốc, ảnh đã dựng)?')) return;
    await api('DELETE', `/api/products/${state.slug}`);
    state.slug = null;
    $('#workspace').classList.add('hidden');
    $('#panel').classList.add('hidden');
    $('#emptyState').classList.remove('hidden');
    loadList();
  };
  $('#aiEdit').onclick = () => askClaude('edit');
  $('#aiFill').onclick = () => askClaude('fill');
  $('#aiPrompt').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) askClaude('edit');
  });

  const dz = $('#dropzone');
  $('#fileInput').onchange = (e) => upload([...e.target.files]).finally(() => (e.target.value = ''));
  dz.addEventListener('dragover', (e) => {
    e.preventDefault();
    dz.classList.add('drag');
  });
  dz.addEventListener('dragleave', () => dz.classList.remove('drag'));
  dz.addEventListener('drop', (e) => {
    e.preventDefault();
    dz.classList.remove('drag');
    upload([...e.dataTransfer.files].filter((f) => f.type.startsWith('image/')));
  });

  await loadList();
  if (state.products[0]) select(state.products[0].slug);
})();
