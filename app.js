(function(){
  const $ = (sel, root=document) => root.querySelector(sel);
  const $$ = (sel, root=document) => [...root.querySelectorAll(sel)];

  const form = $('#item-form');
  const listEl = $('#list');
  const usedListEl = $('#used-list');
  const emptyUpcoming = $('#empty-upcoming');
  const emptyUsed = $('#empty-used');
  const search = $('#search');
  const exportBtn = $('#export-btn');
  const importFile = $('#import-file');
  const clearUsedBtn = $('#clear-used');

  const editDialog = $('#edit-dialog');
  const editForm = $('#edit-form');
  const editFields = {
    title: $('#edit-title'),
    date: $('#edit-date'),
    time: $('#edit-time'),
    location: $('#edit-location'),
    notes: $('#edit-notes'),
  };
  let editingId = null;

  const TPL = $('#item-template');
  const USED_TPL = $('#used-item-template');

  const LS_KEYS = {UPCOMING:'itinerary_items', USED:'itinerary_used'};

  function uid(){ return Date.now().toString(36)+Math.random().toString(36).slice(2,8); }

  function load(key){
    try { return JSON.parse(localStorage.getItem(key)||'[]'); } catch(e){ return []; }
  }
  function save(key, data){
    localStorage.setItem(key, JSON.stringify(data));
  }

  function normalize(item){
    return {
      id: item.id || uid(),
      title: (item.title||'').trim(),
      date: item.date || '',
      time: item.time || '',
      location: item.location || '',
      notes: item.notes || '',
      createdAt: item.createdAt || new Date().toISOString(),
      usedAt: item.usedAt || null
    };
  }

  function sortItems(items){
    return items.sort((a,b)=>{
      const ad = (a.date||'') + ' ' + (a.time||'');
      const bd = (b.date||'') + ' ' + (b.time||'');
      if(ad.trim()==='' && bd.trim()==='') return (a.createdAt||'').localeCompare(b.createdAt||'');
      if(ad.trim()==='') return 1;
      if(bd.trim()==='') return -1;
      return ad.localeCompare(bd);
    });
  }

  function render(){
    const query = search.value.toLowerCase().trim();
    const items = sortItems(load(LS_KEYS.UPCOMING));
    const used = sortItems(load(LS_KEYS.USED));

    listEl.innerHTML='';
    usedListEl.innerHTML='';

    let shownUpcoming = 0;
    for(const item of items){
      if(query && !JSON.stringify(item).toLowerCase().includes(query)) continue;
      const li = TPL.content.firstElementChild.cloneNode(true);
      $('.item-title', li).textContent = item.title;
      const metaBits = [];
      if(item.date) metaBits.push(item.date);
      if(item.time) metaBits.push(item.time);
      if(item.location) metaBits.push('• ' + item.location);
      $('.item-meta', li).textContent = metaBits.join(' ');
      $('.item-notes', li).textContent = item.notes || '';
      $('[data-action="use"]', li).addEventListener('click', ()=> markUsed(item.id));
      $('[data-action="edit"]', li).addEventListener('click', ()=> openEdit(item.id));
      $('[data-action="delete"]', li).addEventListener('click', ()=> remove(item.id));
      listEl.appendChild(li);
      shownUpcoming++;
    }
    emptyUpcoming.style.display = shownUpcoming ? 'none' : 'block';

    let shownUsed = 0;
    for(const item of used){
      if(query && !JSON.stringify(item).toLowerCase().includes(query)) continue;
      const li = USED_TPL.content.firstElementChild.cloneNode(true);
      $('.item-title', li).textContent = item.title;
      const metaBits = [];
      const when = item.usedAt ? new Date(item.usedAt) : null;
      if(item.date) metaBits.push(item.date);
      if(item.time) metaBits.push(item.time);
      if(when) metaBits.push('• used ' + when.toLocaleString());
      $('.item-meta', li).textContent = metaBits.join(' ');
      $('.item-notes', li).textContent = item.notes || '';
      $('[data-action="restore"]', li).addEventListener('click', ()=> restore(item.id));
      $('[data-action="delete"]', li).addEventListener('click', ()=> remove(item.id, true));
      usedListEl.appendChild(li);
      shownUsed++;
    }
    emptyUsed.style.display = shownUsed ? 'none' : 'block';
  }

  function add(item){
    const items = load(LS_KEYS.UPCOMING);
    items.push(normalize(item));
    save(LS_KEYS.UPCOMING, items);
    render();
  }

  function remove(id, fromUsed=false){
    const key = fromUsed ? LS_KEYS.USED : LS_KEYS.UPCOMING;
    const items = load(key).filter(i=>i.id!==id);
    save(key, items);
    render();
  }

  function markUsed(id){
    const upcoming = load(LS_KEYS.UPCOMING);
    const idx = upcoming.findIndex(i=>i.id===id);
    if(idx===-1) return;
    const [item] = upcoming.splice(idx,1);
    item.usedAt = new Date().toISOString();
    const used = load(LS_KEYS.USED);
    used.push(item);
    save(LS_KEYS.UPCOMING, upcoming);
    save(LS_KEYS.USED, used);
    render();
  }

  function restore(id){
    const used = load(LS_KEYS.USED);
    const idx = used.findIndex(i=>i.id===id);
    if(idx===-1) return;
    const [item] = used.splice(idx,1);
    item.usedAt = null;
    const upcoming = load(LS_KEYS.UPCOMING);
    upcoming.push(item);
    save(LS_KEYS.UPCOMING, upcoming);
    save(LS_KEYS.USED, used);
    render();
  }

  function openEdit(id){
    const all = load(LS_KEYS.UPCOMING);
    const item = all.find(i=>i.id===id);
    if(!item) return;
    editingId = id;
    editFields.title.value = item.title;
    editFields.date.value = item.date;
    editFields.time.value = item.time;
    editFields.location.value = item.location;
    editFields.notes.value = item.notes;
    editDialog.showModal();
  }

  function saveEdit(){
    if(!editingId) return;
    const items = load(LS_KEYS.UPCOMING);
    const idx = items.findIndex(i=>i.id===editingId);
    if(idx===-1) return;
    items[idx] = normalize({
      ...items[idx],
      title: editFields.title.value,
      date: editFields.date.value,
      time: editFields.time.value,
      location: editFields.location.value,
      notes: editFields.notes.value,
    });
    save(LS_KEYS.UPCOMING, items);
    editingId = null;
    render();
  }

  // Event wiring
  form.addEventListener('submit', (e)=>{
    e.preventDefault();
    const title = $('#title').value.trim();
    if(!title){ $('#title').focus(); return; }
    add({
      title,
      date: $('#date').value,
      time: $('#time').value,
      location: $('#location').value.trim(),
      notes: $('#notes').value.trim()
    });
    form.reset();
    $('#title').focus();
  });

  search.addEventListener('input', render);

  exportBtn.addEventListener('click', ()=>{
    const data = {
      upcoming: load(LS_KEYS.UPCOMING),
      used: load(LS_KEYS.USED),
      exportedAt: new Date().toISOString(),
      app: 'itinerary-checklist'
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], {type:'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'itinerary-backup.json';
    document.body.appendChild(a);
    a.click();
    URL.revokeObjectURL(url);
    a.remove();
  });

  importFile.addEventListener('change', (e)=>{
    const file = e.target.files[0];
    if(!file) return;
    const reader = new FileReader();
    reader.onload = ()=>{
      try{
        const data = JSON.parse(reader.result);
        if(Array.isArray(data.upcoming)) save(LS_KEYS.UPCOMING, data.upcoming.map(normalize));
        if(Array.isArray(data.used)) save(LS_KEYS.USED, data.used.map(normalize));
        render();
      }catch(err){
        alert('Import failed: invalid JSON');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  clearUsedBtn.addEventListener('click', ()=>{
    if(confirm('Delete all used items? This cannot be undone.')){
      save(LS_KEYS.USED, []);
      render();
    }
  });

  editForm.addEventListener('submit', (e)=>{
    e.preventDefault();
    saveEdit();
    editDialog.close();
  });

  // Initial paint
  render();
})();