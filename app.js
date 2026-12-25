(function(){
'use strict';
var CARDS = window.STASH_CARDS || [];
var THEMES = {
  qhse:{name:'QHSE & RSE', short:'QHSE', desc:'Prévention, normes, RSE', emoji:'🛡️'},
  dev:{name:'Développement personnel', short:'Dév. perso', desc:'Habitudes, focus, clarté', emoji:'🌱'},
  droit:{name:'Droit', short:'Droit', desc:'Responsabilités, contrats, pénal', emoji:'⚖️'},
  acr:{name:'Acronymes', short:'Acronymes', desc:'Sigles QHSE, RSE et prévention', emoji:'🔤'}
};
var ORDER = ['qhse','acr','dev','droit'];
var KEY = 'stash_perso_v1';
var $ = function(id){ return document.getElementById(id); };

/* ---------- état ---------- */
function defaultState(){
  return {onboarded:false, topics:['qhse','acr','dev','droit'], goal:5, saved:[], read:{}, days:{}, goalDate:null, streakLast:null, streakN:0};
}
function normalize(s){
  var d = defaultState();
  if(!s || typeof s !== 'object') return d;
  if(s.onboarded) d.onboarded = true;
  if(Array.isArray(s.topics)){ d.topics = ORDER.filter(function(t){ return s.topics.indexOf(t) >= 0; }); if(!d.topics.length) d.topics = ORDER.slice(); }
  if(d.topics.indexOf('acr') < 0){ d.topics.push('acr'); d.topics = ORDER.filter(function(t){ return d.topics.indexOf(t) >= 0; }); }
  if([3,5,10].indexOf(s.goal) >= 0) d.goal = s.goal;
  if(Array.isArray(s.saved)) d.saved = s.saved.filter(function(id){ return CARDS.some(function(c){ return c.id === id; }); });
  if(s.read && typeof s.read === 'object') d.read = s.read;
  if(s.days && typeof s.days === 'object') d.days = s.days;
  d.goalDate = s.goalDate || null; d.streakLast = s.streakLast || null; d.streakN = s.streakN || 0;
  return d;
}
var state = defaultState();
try{ var raw = localStorage.getItem(KEY); if(raw) state = normalize(JSON.parse(raw)); }catch(e){}
function saveState(){
  try{
    var oldDays = state.days, keys = Object.keys(oldDays);
    if(keys.length > 400){ keys.sort(); state.days = {}; keys.slice(-400).forEach(function(k){ state.days[k] = oldDays[k]; }); }
    localStorage.setItem(KEY, JSON.stringify(state));
  }catch(e){}
}

/* ---------- dates ---------- */
function dstr(d){ return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); }
function today(){ return dstr(new Date()); }
function yesterday(){ var d = new Date(); d.setDate(d.getDate()-1); return dstr(d); }
function currentStreak(){
  if(!state.streakLast) return 0;
  if(state.streakLast === today() || state.streakLast === yesterday()) return state.streakN || 0;
  return 0;
}

/* ---------- outils ---------- */
function esc(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function hashStr(s){ var h = 2166136261; for(var i=0;i<s.length;i++){ h ^= s.charCodeAt(i); h = Math.imul(h,16777619); } return h >>> 0; }
function mulberry32(a){ return function(){ a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
var toastTimer = null;
function toast(msg){
  var el = $('toast'); if(!el) return;
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(function(){ el.classList.remove('show'); }, 2400);
}
function cardById(id){ for(var i=0;i<CARDS.length;i++){ if(CARDS[i].id === id) return CARDS[i]; } return null; }
var view = 'flux';

/* ---------- flux ---------- */
var feedCards = [], activeIdx = 0, io = null;

function buildFeed(){
  var rnd = mulberry32(hashStr('stash-' + today()));
  var allowed = ORDER.filter(function(t){ return state.topics.indexOf(t) >= 0; });
  var groups = {};
  allowed.forEach(function(t){
    var arr = CARDS.filter(function(c){ return c.theme === t; });
    for(var i=arr.length-1;i>0;i--){ var j = Math.floor(rnd()*(i+1)); var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp; }
    arr.sort(function(a,b){ return (state.read[a.id]?1:0) - (state.read[b.id]?1:0); });
    groups[t] = arr;
  });
  var out = [], idx = {}, more = true;
  allowed.forEach(function(t){ idx[t] = 0; });
  while(more){
    more = false;
    allowed.forEach(function(t){
      var g = groups[t];
      if(idx[t] < g.length){ out.push(g[idx[t]]); idx[t]++; more = true; }
    });
  }
  return out;
}

function ideaHTML(c, pos, total){
  var saved = state.saved.indexOf(c.id) >= 0;
  var T = THEMES[c.theme];
  return '<article class="idea" data-theme="' + c.theme + '" data-id="' + c.id + '">' +
    '<div class="idea-top"><span class="themetag"><i></i>' + T.name + '</span><span class="counter">' + (pos+1) + ' / ' + total + '</span></div>' +
    '<div class="idea-body">' +
      (c.image ? '<div class="art"><img src="' + esc(c.image) + '" alt="Illustration ' + esc(c.title.split(' — ')[0]) + '" loading="lazy" decoding="async"></div>' : '<div class="emoji-badge">' + c.emoji + '</div>') +
      '<h2>' + esc(c.title) + '</h2>' +
      '<p class="txt">' + esc(c.body) + '</p>' +
      (c.tip ? '<div class="tip"><b>' + (c.image ? 'À retenir' : 'À essayer') + '</b>' + esc(c.tip) + '</div>' : '') +
      '<div class="src"><b>Source</b>' + esc(c.source) + '</div>' +
    '</div>' +
    '<div class="idea-actions">' +
      '<button class="btn-save' + (saved ? ' saved' : '') + '" data-save="' + c.id + '" aria-pressed="' + (saved ? 'true' : 'false') + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4h12v17l-6-4-6 4V4Z"/></svg><span>' + (saved ? 'Gardé' : 'Garder') + '</span></button>' +
      '<button class="btn-next" data-next="1">Suivant <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>' +
    '</div>' +
  '</article>';
}

function renderFeed(){
  feedCards = buildFeed();
  var el = $('feed');
  if(!feedCards.length){
    el.innerHTML = '<div class="feed-end"><div class="big">🗂️</div><h3>Aucun thème sélectionné</h3><p>Choisis au moins un thème dans « Moi » pour remplir ton flux.</p></div>';
    return;
  }
  var html = feedCards.map(function(c,i){ return ideaHTML(c, i, feedCards.length); }).join('');
  html += '<div class="feed-end"><div class="big">🌙</div><h3 style="font-family:Georgia,serif;font-size:24px;color:#f3efe6;margin-bottom:8px">Tu as fait le tour</h3><p style="max-width:280px;line-height:1.55;font-size:14.5px">Reviens demain pour de nouvelles idées, ou reprends le fil depuis le début.</p><button class="cta-mini" data-restart="1" style="margin-top:14px">Repartir du début</button></div>';
  el.innerHTML = html;
  el.scrollTop = 0;
  activeIdx = 0;
  observeCards();
}

function observeCards(){
  if(io) io.disconnect();
  if(!('IntersectionObserver' in window)) return;
  io = new IntersectionObserver(function(entries){
    entries.forEach(function(en){
      if(en.isIntersecting && en.intersectionRatio >= 0.6){
        var id = en.target.getAttribute('data-id');
        if(id){
          var i = feedCards.findIndex(function(c){ return c.id === id; });
          if(i >= 0) activeIdx = i;
          markRead(id);
        }
      }
    });
  }, {root: $('feed'), threshold:[0.6]});
  var nodes = $('feed').querySelectorAll('.idea');
  for(var i=0;i<nodes.length;i++) io.observe(nodes[i]);
}

function markRead(id){
  var t = today();
  if(state.read[id] === t) return;
  state.read[id] = t;
  state.days[t] = (state.days[t] || 0) + 1;
  saveState();
  updateChrome();
  checkGoal();
  if(view === 'moi') renderMoi();
  if(view === 'explorer') renderExplorer();
}

function checkGoal(){
  var t = today();
  var n = state.days[t] || 0;
  if(n >= state.goal && state.goalDate !== t){
    state.goalDate = t;
    state.streakN = (state.streakLast === yesterday()) ? (state.streakN || 0) + 1 : 1;
    state.streakLast = t;
    saveState();
    updateChrome();
    toast('Objectif atteint · série de ' + state.streakN + ' jour' + (state.streakN > 1 ? 's' : ''));
    if(view === 'moi') renderMoi();
  }
}

function toggleSave(id){
  var i = state.saved.indexOf(id);
  if(i >= 0) state.saved.splice(i,1); else state.saved.unshift(id);
  saveState();
  syncSaveButtons(id);
  updateChrome();
  toast(i >= 0 ? 'Retiré de tes stashes' : 'Gardé dans tes stashes');
  if(view === 'stashes') renderStashes();
  if(view === 'explorer') renderExplorer();
}

function syncSaveButtons(id){
  var nodes = document.querySelectorAll('[data-save="' + id + '"]');
  var saved = state.saved.indexOf(id) >= 0;
  for(var i=0;i<nodes.length;i++){
    var b = nodes[i];
    b.classList.toggle('saved', saved);
    b.setAttribute('aria-pressed', saved ? 'true' : 'false');
    var sp = b.querySelector('span'); if(sp) sp.textContent = saved ? 'Gardé' : 'Garder';
  }
}

/* ---------- chrome ---------- */
function updateChrome(){
  var t = today();
  var n = state.days[t] || 0;
  $('streakNum').textContent = currentStreak();
  var gc = $('goalChip');
  gc.textContent = Math.min(n, state.goal) + '/' + state.goal;
  gc.classList.toggle('good', n >= state.goal);
  var badge = $('stashBadge');
  badge.textContent = state.saved.length;
  badge.style.display = state.saved.length ? 'inline-flex' : 'none';
  $('streakChip').title = 'Série : ' + currentStreak() + ' jour(s)';
}

/* ---------- navigation ---------- */
function setTab(tab){
  view = tab;
  var views = document.querySelectorAll('.view');
  for(var i=0;i<views.length;i++) views[i].classList.toggle('on', views[i].id === 'view-' + tab);
  var tabs = document.querySelectorAll('#tabbar button');
  for(var j=0;j<tabs.length;j++) tabs[j].classList.toggle('on', tabs[j].getAttribute('data-tab') === tab);
  if(tab === 'stashes') renderStashes();
  if(tab === 'explorer') renderExplorer();
  if(tab === 'moi') renderMoi();
  if(tab !== 'flux') window.scrollTo(0,0);
}

/* ---------- stashes ---------- */
var stashFilter = 'all', stashQuery = '';
function renderStashChips(){
  var q = stashQuery.trim().toLowerCase();
  var pool = state.saved.map(cardById).filter(function(c){ return c && (!q || (c.title + ' ' + c.body + ' ' + c.source).toLowerCase().indexOf(q) >= 0); });
  var counts = {all: pool.length};
  ORDER.forEach(function(t){ counts[t] = pool.filter(function(c){ return c.theme === t; }).length; });
  var html = '<button class="fchip' + (stashFilter === 'all' ? ' on' : '') + '" data-sf="all">Tous · ' + counts.all + '</button>';
  ORDER.forEach(function(t){
    html += '<button class="fchip' + (stashFilter === t ? ' on' : '') + '" data-sf="' + t + '">' + THEMES[t].short + ' · ' + counts[t] + '</button>';
  });
  $('stashChips').innerHTML = html;
}
function renderStashes(){
  renderStashChips();
  $('stashLead').textContent = state.saved.length ? state.saved.length + ' idée' + (state.saved.length > 1 ? 's' : '') + ' gardée' + (state.saved.length > 1 ? 's' : '') + ' · classées par thème' : 'Les idées que tu gardes pendant le flux arrivent ici.';
  var list = $('stashList');
  if(!state.saved.length){
    list.innerHTML = '<div class="empty"><div class="big">🔖</div><h3>Rien de gardé pour l\'instant</h3><p>Pendant le flux, touche « Garder » sur une idée qui te parle : tu la retrouveras ici, même hors connexion.</p><button class="cta-mini" data-goto="flux">Ouvrir le flux</button></div>';
    return;
  }
  var q = stashQuery.trim().toLowerCase();
  var items = state.saved.map(cardById).filter(function(c){
    if(!c) return false;
    if(stashFilter !== 'all' && c.theme !== stashFilter) return false;
    if(q && (c.title + ' ' + c.body + ' ' + c.source).toLowerCase().indexOf(q) < 0) return false;
    return true;
  });
  if(!items.length){
    list.innerHTML = '<div class="empty"><div class="big">🔍</div><h3>Aucune idée ne correspond</h3><p>Essaie un autre mot ou retire le filtre de thème.</p></div>';
    return;
  }
  list.innerHTML = '<div class="rows">' + items.map(rowHTML).join('') + '</div>';
}

function rowHTML(c, idx){
  var saved = state.saved.indexOf(c.id) >= 0;
  var T = THEMES[c.theme];
  var read = state.read[c.id] === today();
  return '<button class="row" data-open="' + c.id + '">' +
    '<span class="rtile" data-theme="' + c.theme + '">' + c.emoji + '</span>' +
    '<span class="rmain"><span class="rtitle">' + esc(c.title) + '</span><span class="rsub">' + esc(c.source) + '</span></span>' +
    '<span class="rstate"><span class="dot' + (saved ? ' saved' : '') + '"></span></span>' +
  '</button>';
}

/* ---------- explorer ---------- */
var exploreFilter = 'all', exploreQuery = '';
function renderExplorerChips(){
  var q = exploreQuery.trim().toLowerCase();
  var pool = CARDS.filter(function(c){ return !q || (c.title + ' ' + c.body + ' ' + c.source + ' ' + c.tip).toLowerCase().indexOf(q) >= 0; });
  var html = '<button class="fchip' + (exploreFilter === 'all' ? ' on' : '') + '" data-ef="all">Tout · ' + pool.length + '</button>';
  ORDER.forEach(function(t){
    var n = pool.filter(function(c){ return c.theme === t; }).length;
    html += '<button class="fchip' + (exploreFilter === t ? ' on' : '') + '" data-ef="' + t + '">' + THEMES[t].short + ' · ' + n + '</button>';
  });
  $('exploreChips').innerHTML = html;
}
function renderExplorer(){
  renderExplorerChips();
  var counts = ORDER.map(function(t){ return THEMES[t].short + ' ' + CARDS.filter(function(c){ return c.theme === t; }).length; }).join(' · ');
  $('exploreLead').textContent = CARDS.length + ' idées · ' + counts;
  var q = exploreQuery.trim().toLowerCase();
  var items = CARDS.filter(function(c){
    if(exploreFilter !== 'all' && c.theme !== exploreFilter) return false;
    if(q && (c.title + ' ' + c.body + ' ' + c.source + ' ' + c.tip).toLowerCase().indexOf(q) < 0) return false;
    return true;
  });
  if(!items.length){
    $('exploreList').innerHTML = '<div class="empty"><div class="big">🔍</div><h3>Aucune idée trouvée</h3><p>Essaie un mot plus simple : « risque », « habitude », « contrat »…</p></div>';
    return;
  }
  $('exploreList').innerHTML = '<div class="rows">' + items.map(rowHTML).join('') + '</div>';
}

/* ---------- moi ---------- */
function renderMoi(){
  var hour = new Date().getHours();
  $('helloLine').textContent = (hour >= 18 || hour < 5 ? 'Bonsoir' : 'Bonjour') + ' Samir';
  var unique = Object.keys(state.read).length;
  var n = state.days[today()] || 0;
  $('stRead').textContent = unique;
  $('stStreak').innerHTML = currentStreak() + '<small>j</small>';
  $('stSaved').textContent = state.saved.length;
  $('stToday').innerHTML = n + '<small>/' + state.goal + '</small>';
  var html = '';
  ORDER.forEach(function(t){
    var total = CARDS.filter(function(c){ return c.theme === t; }).length;
    var done = CARDS.filter(function(c){ return c.theme === t && state.read[c.id]; }).length;
    var pct = total ? Math.round(done / total * 100) : 0;
    html += '<div class="prow" data-theme="' + t + '"><div class="ptop"><span>' + THEMES[t].name + '</span><span>' + done + ' / ' + total + ' · ' + pct + ' %</span></div><div class="pbar"><i style="width:' + pct + '%"></i></div></div>';
  });
  $('progList').innerHTML = html;
  var segs = document.querySelectorAll('#goalSeg button');
  for(var i=0;i<segs.length;i++) segs[i].classList.toggle('on', parseInt(segs[i].getAttribute('data-goal'),10) === state.goal);
}

/* ---------- fiche détail ---------- */
var sheetId = null;
function openSheet(id){
  var c = cardById(id); if(!c) return;
  sheetId = id;
  var saved = state.saved.indexOf(id) >= 0;
  var el = $('sheet');
  el.setAttribute('data-theme', c.theme);
  el.innerHTML = '<div class="handle"></div>' +
    '<div style="display:flex;align-items:center;justify-content:space-between"><span class="themetag"><i></i>' + THEMES[c.theme].name + '</span><button data-close-sheet="1" aria-label="Fermer" style="width:36px;height:36px;border-radius:50%;background:rgba(255,255,255,.08);font-size:16px">✕</button></div>' +
    (c.image ? '<div class="art"><img src="' + esc(c.image) + '" alt="Illustration ' + esc(c.title.split(' — ')[0]) + '" loading="lazy" decoding="async"></div>' : '<div class="emoji-badge">' + c.emoji + '</div>') +
    '<h2>' + esc(c.title) + '</h2>' +
    '<p class="txt">' + esc(c.body) + '</p>' +
    (c.tip ? '<div class="tip"><b>' + (c.image ? 'À retenir' : 'À essayer') + '</b>' + esc(c.tip) + '</div>' : '') +
    '<div class="src"><b>Source</b>' + esc(c.source) + '</div>' +
    '<div class="sheet-actions"><button class="btn-save' + (saved ? ' saved' : '') + '" data-save="' + c.id + '" aria-pressed="' + (saved ? 'true' : 'false') + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4h12v17l-6-4-6 4V4Z"/></svg><span>' + (saved ? 'Gardé' : 'Garder') + '</span></button></div>' +
    '<button class="sheet-close" data-close-sheet="1">Fermer</button>';
  el.scrollTop = 0;
  $('sheetWrap').classList.add('open');
  markRead(id);
}
function closeSheet(){
  sheetId = null;
  $('sheetWrap').classList.remove('open');
}

/* ---------- onboarding ---------- */
var obSel = {}, obGoalVal = 5;
function renderOnboard(){
  obSel = {}; ORDER.forEach(function(t){ obSel[t] = true; }); obGoalVal = 5;
  var counts = {}; ORDER.forEach(function(t){ counts[t] = CARDS.filter(function(c){ return c.theme === t; }).length; });
  $('obThemes').innerHTML = ORDER.map(function(t){
    return '<button class="ob-theme on" data-obtheme="' + t + '"><span class="tile">' + THEMES[t].emoji + '</span><span class="tt"><b>' + THEMES[t].name + '</b><span>' + THEMES[t].desc + ' · ' + counts[t] + ' idées</span></span><span class="tick">✓</span></button>';
  }).join('');
  $('obGoal').querySelectorAll('button').forEach(function(b){ b.classList.toggle('on', b.getAttribute('data-obgoal') === '5'); });
  $('onboard').classList.add('open');
}
function startFromOnboard(){
  var chosen = ORDER.filter(function(t){ return obSel[t]; });
  if(!chosen.length){ toast('Choisis au moins un thème'); return; }
  state.topics = chosen; state.goal = obGoalVal; state.onboarded = true;
  saveState();
  $('onboard').classList.remove('open');
  renderFeed(); updateChrome(); renderMoi();
  toast('Bienvenue Samir · bonne lecture');
}

/* ---------- export / import ---------- */
function exportProgress(){
  var data = {app:'stash', version:1, exportedAt:new Date().toISOString(), state:state};
  var blob = new Blob([JSON.stringify(data, null, 2)], {type:'application/json'});
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url; a.download = 'stash-progression-' + today() + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function(){ URL.revokeObjectURL(url); }, 3000);
  toast('Sauvegarde exportée');
}
function importProgress(file){
  if(!file) return;
  var fr = new FileReader();
  fr.onload = function(){
    try{
      var parsed = JSON.parse(fr.result);
      var incoming = parsed.state || parsed;
      if(!incoming || typeof incoming !== 'object') throw new Error('bad');
      if(!window.confirm('Remplacer ta progression actuelle par cette sauvegarde ?')) return;
      state = normalize(incoming); state.onboarded = true;
      saveState(); location.reload();
    }catch(e){ toast('Fichier de sauvegarde illisible'); }
  };
  fr.readAsText(file);
}

/* ---------- clics ---------- */
document.addEventListener('click', function(e){
  var el;
  el = e.target.closest('[data-tab]');
  if(el){ setTab(el.getAttribute('data-tab')); return; }
  el = e.target.closest('[data-save]');
  if(el){ toggleSave(el.getAttribute('data-save')); return; }
  el = e.target.closest('[data-next]');
  if(el){
    var card = el.closest('.idea');
    if(card){
      var all = $('feed').querySelectorAll('.idea');
      var idx = Array.prototype.indexOf.call(all, card);
      if(idx >= 0 && all[idx+1]) all[idx+1].scrollIntoView({behavior:'smooth', block:'start'});
      else { var end = $('feed').querySelector('.feed-end'); if(end) end.scrollIntoView({behavior:'smooth', block:'start'}); }
    }
    return;
  }
  el = e.target.closest('[data-restart]');
  if(el){ $('feed').scrollTo({top:0, behavior:'smooth'}); return; }
  el = e.target.closest('[data-open]');
  if(el){ openSheet(el.getAttribute('data-open')); return; }
  el = e.target.closest('[data-close-sheet]');
  if(el){ closeSheet(); return; }
  el = e.target.closest('[data-goto]');
  if(el){ setTab(el.getAttribute('data-goto')); return; }
  el = e.target.closest('[data-sf]');
  if(el){ stashFilter = el.getAttribute('data-sf'); renderStashes(); return; }
  el = e.target.closest('[data-ef]');
  if(el){ exploreFilter = el.getAttribute('data-ef'); renderExplorer(); return; }
  el = e.target.closest('[data-goal]');
  if(el){
    state.goal = parseInt(el.getAttribute('data-goal'),10); saveState(); renderMoi(); updateChrome(); checkGoal();
    toast('Objectif : ' + state.goal + ' idées par jour'); return;
  }
  el = e.target.closest('[data-obtheme]');
  if(el){
    var t = el.getAttribute('data-obtheme');
    obSel[t] = !obSel[t];
    el.classList.toggle('on', obSel[t]);
    el.querySelector('.tick').textContent = obSel[t] ? '✓' : '';
    return;
  }
  el = e.target.closest('[data-obgoal]');
  if(el){
    obGoalVal = parseInt(el.getAttribute('data-obgoal'),10);
    $('obGoal').querySelectorAll('button').forEach(function(b){ b.classList.toggle('on', b === el); });
    return;
  }
  if(e.target.closest('#obStart')){ startFromOnboard(); return; }
  if(e.target.closest('#btnExport')){ exportProgress(); return; }
  if(e.target.closest('#btnImport')){ $('fileImport').click(); return; }
  if(e.target.closest('#btnReset')){
    if(window.confirm('Effacer toute ta progression Stash sur cet appareil ? Cette action est définitive.')){
      try{ localStorage.removeItem(KEY); }catch(err){}
      location.reload();
    }
    return;
  }
  if(e.target.closest('#sheetBg')){ closeSheet(); return; }
});
document.addEventListener('keydown', function(e){ if(e.key === 'Escape') closeSheet(); });
$('stashSearch').addEventListener('input', function(e){ stashQuery = e.target.value; renderStashes(); });
$('exploreSearch').addEventListener('input', function(e){ exploreQuery = e.target.value; renderExplorer(); });
$('fileImport').addEventListener('change', function(e){ importProgress(e.target.files && e.target.files[0]); e.target.value = ''; });

/* ---------- installation PWA ---------- */
var deferredPrompt = null;
window.addEventListener('beforeinstallprompt', function(e){
  e.preventDefault(); deferredPrompt = e;
  var b = $('btnInstall'); if(b) b.hidden = false;
});
(function(){
  var b = $('btnInstall'); if(!b) return;
  var isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  var standalone = window.navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  if(isIOS && !standalone) b.hidden = false;
  b.addEventListener('click', function(){
    if(deferredPrompt){ deferredPrompt.prompt(); deferredPrompt.userChoice.then(function(){ deferredPrompt = null; b.hidden = true; }); }
    else { toast('Partage → Sur l\'écran d\'accueil pour installer Stash'); }
  });
})();
if('serviceWorker' in navigator){ window.addEventListener('load', function(){ navigator.serviceWorker.register('sw.js').catch(function(){}); }); }

/* ---------- démarrage ---------- */
function init(){
  updateChrome();
  if(state.onboarded){ $('onboard').classList.remove('open'); renderFeed(); } else { $('feed').innerHTML = ''; renderOnboard(); }
  renderStashes(); renderExplorer(); renderMoi();
}
init();

})();
