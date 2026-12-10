import {chapters} from './book3d-data.js?v=reader-2';
import {letterScenes} from './book3d-letter-scenes.js?v=reading-motion-1';

const get = id => document.getElementById(id);
const write = (id, value) => { get(id).textContent = value; };
const catalogue = get('letter-picker');
const left = get('letter-pane');
const body = get('letter-body');
const stage = get('scene-stage');
const visualPane = get('visual-pane');
const scenePicker = get('scene-picker');
const nextSceneButton = get('next-scene');
const workspace = document.querySelector('.study-workspace');
const tabs = [...document.querySelectorAll('button[data-tab]')];
const prefersReduced = matchMedia('(prefers-reduced-motion: reduce)');
const smallScreen = matchMedia('(max-width: 770px)');
const illustrated = new Map();
const groups = new Map([['partnership','Buffett Partnership'],['berkshire','Berkshire Hathaway'],['ngoai-nien-do','Văn bản ngoài niên độ']]);
const evidenceText = {
  '1986': 'Suy nghĩ kỹ những câu hỏi ấy, ta có thể hiểu thêm',
  '2007': 'Cuối cùng, tôi còn phạm sai lầm tệ hơn khi gật đầu mua Dexter',
  '2011': 'Hiện lượng vàng trên thế giới vào khoảng 170.000 tấn',
  '2022': 'Năm 1994, Coca-Cola trả chúng tôi 75 triệu USD'
};
for (const item of [...letterScenes, ...chapters.map(chapter => ({
  ...chapter, id:'brk-' + chapter.id, anchor:evidenceText[chapter.id]
}))]) {
  if (!illustrated.has(item.id)) illustrated.set(item.id,[]);
  illustrated.get(item.id).push(item);
}
const readPositions = new Map();
let entries = new Map(chapters.map(chapter => ['brk-' + chapter.id, {id:'brk-' + chapter.id, year:chapter.id,title:chapter.title,date:chapter.id,volume:'berkshire'}]));
let current;
let chapter;
let stateIndex = 0;
let evidence;
let request;
let scene;
let mode = 'flat';
let reduced = prefersReduced.matches;
let sceneUnavailable = false;
let startingScene = false;
let inView = false;
let cues = [];
let cueTimer = 0;
let auto = false;
let stops = [];
let activeStop = -1;
let scrollTimer = 0;
let lastScroll = 0;
let nextStop = -1;
let highlighted;

function optionGroup(label, values) {
  const group = document.createElement('optgroup');
  group.label = label;
  for (const item of values) {
    const option = document.createElement('option');
    option.value = item.id;
    option.textContent = `${item.year} · ${item.title}`;
    group.append(option);
  }
  return group;
}

function fillCatalogue() {
  const all = [...entries.values()];
  catalogue.replaceChildren(...[...groups].flatMap(([key,label]) => {
    const letters = all.filter(item => item.volume === key);
    return letters.length ? [optionGroup(label,letters)] : [];
  }));
  if (current) catalogue.value = current;
}

function loadArchive() {
  return fetch('../index.html').then(response => {
    if (!response.ok) throw new Error('Archive catalogue unavailable');
    return response.text();
  }).then(html => {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const records = JSON.parse(doc.getElementById('vu-app-data').textContent);
    entries = new Map(records.filter(item => item.full && /^[a-z]+-[0-9]+$/.test(item.id)).map(item => [item.id,item]));
    fillCatalogue();
  });
}

function routeId() {
  const input = location.hash.slice(1);
  return /^\d{4}$/.test(input) ? 'brk-' + input : input;
}

function setTab(tab) {
  if (tab === 'visual') syncReadingScene();
  workspace.dataset.tab = tab;
  for (const button of tabs) button.setAttribute('aria-pressed', String(button.dataset.tab === tab));
  if (tab === 'visual' && smallScreen.matches) updateScene(false);
}

function locateScenes(article,id) {
  const normalize = text => text.replace(/\s+/g,' ').trim();
  const candidates = [...article.querySelectorAll('.letter-fulltext :is(p,h4,h5,h6,li,caption)')].map(node => ({
    node,text:normalize(node.textContent)
  }));
  return (illustrated.get(id) ?? []).map(item => {
    const matches = candidates.filter(candidate => candidate.text.includes(item.anchor));
    const match = matches.find(candidate => !matches.some(other => other !== candidate && candidate.node.contains(other.node)));
    return match && {item,node:match.node};
  }).filter(Boolean).sort((a,b) => a.node.compareDocumentPosition(b.node) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
}

function setStops(next) {
  stops = next;
  activeStop = -1;
  scenePicker.replaceChildren(...stops.map(({item},index) => new Option(`${index+1}. ${item.title}`,String(index))));
  for (const {node} of stops) node.setAttribute('data-scene-passage','');
  get('scene-navigation').hidden = stops.length < 2;
  get('reading-scene-nav').hidden = !stops.length;
}

function switchScene(index) {
  if (index === activeStop || !stops[index]) return;
  activeStop = index;
  scenePicker.value = String(index);
  evidence = stops[index].node;
  get('jump-evidence').disabled = false;
  if (highlighted !== evidence) {
    highlighted?.removeAttribute('data-evidence-current');
    highlighted = undefined;
  }
  showChapter(stops[index].item,entries.get(current));
}

function readingInset() {
  return left.clientHeight * .32;
}

function syncReadingScene() {
  if (!left.clientHeight || !stops.length) return;
  const rect = left.getBoundingClientRect();
  const atEnd = left.scrollTop > 0 && left.scrollHeight-left.clientHeight-left.scrollTop < 2;
  const readingLine = atEnd ? rect.bottom-22 : rect.top+readingInset();
  let index = 0;
  for (let i = 1; i < stops.length; i++) {
    // A small dead zone at the line avoids reloading a model on every trackpad rebound.
    const margin = i <= activeStop ? 14 : -5;
    if (stops[i].node.getBoundingClientRect().top > readingLine + margin) break;
    index = i;
  }
  switchScene(index);
  const preview = index === 0 && stops[0].node.getBoundingClientRect().top > readingLine;
  const label = preview ? 'Minh họa sắp tới' : 'Minh họa';
  if (get('scene-kicker').textContent !== label) write('scene-kicker',label);
  nextStop = preview ? 0 : index+1;
  const next = stops[nextStop];
  nextSceneButton.disabled = !next;
  nextSceneButton.title = next?.item.title ?? '';
}

function queueSceneSync() {
  if (!stops.length || scrollTimer) return;
  scrollTimer = setTimeout(() => {
    scrollTimer = 0;
    syncReadingScene();
  },105);
}

function onReadingScroll() {
  const offset = left.scrollTop;
  if (chapter && mode === 'webgl' && inView && !reduced && !document.hidden) {
    scene?.nudge(offset-lastScroll);
  }
  lastScroll = offset;
  queueSceneSync();
}

function goToScene(index,focusLetter = false) {
  const stop = stops[index];
  if (!stop) return;
  clearTimeout(scrollTimer);
  scrollTimer = 0;
  if (focusLetter) setTab('text');
  switchScene(index);
  // Keep a native focus target on the right usable on mobile as well.
  if (left.clientHeight) {
    const target = left.scrollTop + stop.node.getBoundingClientRect().top - left.getBoundingClientRect().top;
    left.scrollTo({top:target - readingInset() + 12,behavior:'instant'});
    highlighted?.removeAttribute('data-evidence-current');
    highlighted = stop.node;
    highlighted.setAttribute('data-evidence-current','');
    syncReadingScene();
  }
  if (focusLetter) left.focus({preventScroll:true});
}

function go(id) {
  if (!entries.has(id)) return;
  const hash = '#' + id.replace(/^brk-/, '');
  if (location.hash !== hash) history.pushState(null, '', hash);
  setTab('text');
  open(id);
}

function buildOutline(article) {
  const outline = get('letter-outline');
  const links = Array.from(article.querySelectorAll('.letter-fulltext h4, .letter-fulltext h5'), (heading, index) => {
    if (!heading.id) heading.id = `${current}-section-local-${index}`;
    const a = document.createElement('a');
    a.href = '#' + heading.id;
    a.textContent = heading.textContent.trim();
    a.addEventListener('click', event => {
      event.preventDefault();
      heading.scrollIntoView({block:'start'});
    });
    return a;
  });
  outline.querySelector('nav').replaceChildren(...links);
  outline.hidden = links.length === 0;
  outline.open = false;
}

async function open(id, force = false) {
  const entry = entries.get(id);
  if (!entry || (!force && current === id)) return;
  if (current && body.firstElementChild) readPositions.set(current, left.scrollTop);
  request?.abort();
  clearTimeout(scrollTimer);
  scrollTimer = 0;
  const controller = new AbortController();
  request = controller;
  current = id;
  catalogue.value = id;
  write('letter-date', `${groups.get(entry.volume) || 'Warren Buffett'} · ${entry.date}`);
  write('letter-title', entry.title);
  write('letter-status', 'Đang tải toàn văn…');
  get('letter-outline').hidden = true;
  body.replaceChildren();
  left.scrollTop = 0;
  lastScroll = 0;
  evidence = undefined;
  highlighted = undefined;
  setStops([]);
  get('jump-evidence').disabled = true;
  showChapter(undefined,entry,true);
  try {
    const response = await fetch(`../content/${id}.html`, {signal:controller.signal});
    if (!response.ok) throw new Error('Letter unavailable');
    const markup = await response.text();
    if (controller.signal.aborted) return;
    const wrapper = document.createElement('template');
    wrapper.innerHTML = markup;
    const article = wrapper.content.querySelector('article');
    if (article?.id !== id || !article.querySelector('.letter-fulltext')) throw new Error('Letter mismatch');
    article.querySelector('.letter-main > h3')?.remove();
    article.setAttribute('aria-labelledby','letter-title');
    body.replaceChildren(article);
    buildOutline(article);
    for (const link of article.querySelectorAll('a[href^="#"]')) {
      const hash = link.getAttribute('href');
      const target = document.getElementById(hash.slice(1));
      if (target && article.contains(target)) {
        link.addEventListener('click', event => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          target.scrollIntoView({block:'start'});
        });
      } else if (hash.length > 1) link.setAttribute('href', '../' + hash);
    }
    write('letter-status','');
    setStops(locateScenes(article,id));
    left.scrollTop = readPositions.get(id) ?? 0;
    lastScroll = left.scrollTop;
    syncReadingScene();
    if (stops.length && activeStop < 0) switchScene(0);
    if (!stops.length) showChapter(undefined,entry);
  } catch (error) {
    if (error.name === 'AbortError') return;
    write('letter-status','Chưa tải được bức thư.');
    showChapter(undefined,entry);
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.textContent = 'Tải lại thư';
    retry.addEventListener('click', () => open(id, true));
    body.replaceChildren(retry);
  }
}

function setSource(entry) {
  const primary = entry.links?.find(link => /^https:\/\//i.test(link.url));
  const href = chapter.source ?? primary?.url;
  get('original').hidden = !href;
  if (!href) return;
  get('original').href = href;
  get('original').title = chapter.locator ?? primary.label;
  write('original',chapter.source ? 'Nguồn Berkshire' : primary.label);
}

function showChapter(next,entry,loading = false) {
  stopCues();
  visualPane.scrollTop = 0;
  chapter = next;
  stateIndex = chapter?.initial ?? 0;
  get('scene-ready').hidden = !chapter;
  get('scene-missing').hidden = loading || !!chapter;
  write('scene-title', chapter?.title ?? 'Minh họa cho bức thư');
  write('scene-lead', chapter?.lead ?? '');
  if (!chapter) {
    write('scene-kicker','Minh họa');
    scene?.pause();
    return;
  }
  if (!reduced && inView) {
    stage.animate([{opacity:.64},{opacity:1}],{duration:210,easing:'ease-out'});
  }
  write('interaction-label', chapter.interaction ?? 'Các bước minh họa');
  write('scene-context', chapter.context);
  setSource(entry);
  get('earlier').hidden = !chapter.earlier;
  if (chapter.earlier) get('earlier').href = chapter.earlier;
  get('scene-states').replaceChildren(...chapter.states.map((option,index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = option.label;
    button.addEventListener('click', () => {
      stopCues();
      selectState(index,true);
    });
    return button;
  }));
  selectState(stateIndex,false);
  prepareCues();
  startScene();
}

function selectState(index, animate) {
  stateIndex = index;
  const item = chapter.states[index];
  write('state-value',item.value);
  write('state-detail',item.detail ?? '');
  write('flat-label',chapter.plate ?? item.label);
  write('flat-value',item.value);
  Array.from(get('scene-states').children).forEach((button,i) => button.setAttribute('aria-pressed',String(i===index)));
  updateScene(animate);
}

function updateScene(animate) {
  if (!scene || !chapter || mode !== 'webgl') return;
  scene.show(chapter,stateIndex,{animate:animate && !reduced && inView && !document.hidden});
}

function updatePlaybackControl() {
  get('replay').textContent = auto ? 'Tạm dừng tự diễn' : 'Phát tự diễn';
  get('replay').hidden = reduced || mode !== 'webgl';
  stage.dataset.playback = auto ? 'auto' : 'idle';
  document.querySelector('.scene-result').setAttribute('aria-live', auto ? 'off' : 'polite');
}

function stopCues() {
  clearTimeout(cueTimer);
  cueTimer = 0;
  auto = false;
  cues = [];
  updatePlaybackControl();
}

function prepareCues() {
  if (reduced || !chapter) return;
  cues = chapter.states.map((_,index)=>index).filter(index=>index!==stateIndex);
  auto = true;
  updatePlaybackControl();
  scheduleCues();
}

function scheduleCues(delay = 1650) {
  if (!auto || reduced || !evidence || mode !== 'webgl' || !inView || document.hidden || cueTimer) return;
  cueTimer = setTimeout(() => {
    cueTimer = 0;
    if (!inView || document.hidden) return;
    if (!cues.length) {
      stopCues();
      return;
    }
    selectState(cues.shift(),true);
    scheduleCues((chapter.duration ?? 1550)+1550);
  },delay);
}

function onVisibility() {
  if (!inView || document.hidden) {
    clearTimeout(cueTimer);
    cueTimer = 0;
    scene?.pause();
  } else {
    updateScene(false);
    scheduleCues();
  }
}

function setMode(next) {
  mode = next;
  stage.dataset.mode = mode;
  const webgl = mode === 'webgl';
  write('mode',webgl ? 'Xem bản phẳng' : 'Xem 3D');
  get('motion').hidden = !webgl;
  updatePlaybackControl();
  if (webgl) {
    updateScene(false);
    scheduleCues();
  } else {
    clearTimeout(cueTimer);
    cueTimer = 0;
    scene?.pause();
  }
}

function setMotion(value) {
  reduced = value;
  get('motion').setAttribute('aria-pressed',String(reduced));
  if (reduced) {
    stopCues();
    scene?.resetScroll();
    updateScene(false);
  }
  updatePlaybackControl();
}

function fallback() {
  scene?.dispose();
  scene = undefined;
  sceneUnavailable = true;
  stopCues();
  setMode('flat');
  get('mode').disabled = true;
  write('scene-status','Đang hiển thị bản phẳng.');
}

function startScene() {
  if (scene || startingScene || sceneUnavailable) return;
  if (typeof WebGL2RenderingContext !== 'function') { fallback(); return; }
  startingScene = true;
  import('./book3d-scene.js?v=reading-motion-1').then(({createScene}) => {
    scene = createScene(get('scene-canvas'),stage,fallback);
    get('mode').disabled = false;
    setMode('webgl');
  }).catch(fallback).finally(() => { startingScene = false; });
}

function syncRoute() {
  const route = routeId();
  open(entries.has(route) ? route : 'brk-1986');
}

catalogue.addEventListener('change', () => go(catalogue.value));
left.addEventListener('scroll',onReadingScroll,{passive:true});
nextSceneButton.addEventListener('click', () => {
  syncReadingScene();
  goToScene(nextStop);
});
const readingResize = new ResizeObserver(queueSceneSync);
readingResize.observe(left);
readingResize.observe(body);
scenePicker.addEventListener('change', () => goToScene(Number(scenePicker.value),smallScreen.matches));
document.querySelector('.skip').addEventListener('click', event => {
  event.preventDefault();
  setTab('text');
  left.focus();
});
window.addEventListener('popstate',syncRoute);
window.addEventListener('hashchange',syncRoute);
for (const tab of tabs) tab.addEventListener('click', () => setTab(tab.dataset.tab));
get('show-illustrated').addEventListener('click', () => go('brk-1986'));
get('mode').addEventListener('click', () => setMode(mode === 'webgl' ? 'flat' : 'webgl'));
get('motion').addEventListener('click', () => setMotion(!reduced));
get('replay').addEventListener('click', () => {
  if (auto) {
    stopCues();
    scene?.pause();
  } else {
    selectState(chapter.initial ?? 0,false);
    prepareCues();
  }
});
prefersReduced.addEventListener('change', event => setMotion(event.matches));
new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting && entry.intersectionRatio >= .18;
  onVisibility();
},{threshold:.18}).observe(stage);
document.addEventListener('visibilitychange',onVisibility);
get('jump-evidence').addEventListener('click', () => goToScene(activeStop,true));
setMotion(reduced);
fillCatalogue();
const initial = routeId();
if (entries.has(initial) || !initial) syncRoute();
loadArchive().then(() => {
  if (!current && initial) syncRoute();
  else if (current) {
    const item = entries.get(current);
    write('letter-title',item.title);
    write('letter-date',`${groups.get(item.volume)} · ${item.date}`);
    if (chapter) setSource(item);
  }
}).catch(() => { if (!current) syncRoute(); });
