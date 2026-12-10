(() => {
  'use strict';
  const $ = (selector, container = document) => container.querySelector(selector);
  const $$ = (selector, container = document) => [...container.querySelectorAll(selector)];
  const text = (tag, value, className = '') => {
    const element = document.createElement(tag);
    element.textContent = value;
    if (className) element.className = className;
    return element;
  };
  function anchor(label, href, className = '') {
    const item = text('a', label, className);
    item.setAttribute('href', href);
    return item;
  }
  const documents = new Map();
  const pendingDocuments = new Map();
  function template(id) {
    return document.getElementById(id)?.content || documents.get(id);
  }

  async function getArchiveResource(path, type) {
    const response = await fetch(path, {mode:'same-origin'});
    if (!response.ok) throw new Error('Archive resource unavailable: ' + response.status);
    return type === 'json' ? response.json() : response.text();
  }

  function loadLetter(entry) {
    const key = 'doc-' + entry.id;
    if (documents.has(key)) return Promise.resolve();
    if (!pendingDocuments.has(key)) {
      const request = getArchiveResource('content/' + entry.id + '.html').then(markup => {
        const wrapper = document.createElement('template');
        wrapper.innerHTML = markup;
        const article = wrapper.content.querySelector('article');
        if (article?.id !== entry.id) throw new Error('Letter does not match catalogue');
        for (const link of article.querySelectorAll('[data-source-label]')) {
          const siblings = link.parentElement.querySelectorAll('a');
          if ([...siblings].some(other => other !== link && !other.dataset.sourceLabel && other.href === link.href)) {
            link.remove();
          } else {
            link.textContent = link.dataset.sourceLabel;
          }
        }
        documents.set(key, wrapper.content);
      }).finally(() => pendingDocuments.delete(key));
      pendingDocuments.set(key, request);
    }
    return pendingDocuments.get(key);
  }
  function show(id) { screen.replaceChildren(template(id).cloneNode(true)); }
  const themeStorageKey='wb-archive-theme';
  const themeRoot=document.documentElement;
  let preferredTheme='dark';
  try {
    if (localStorage.getItem(themeStorageKey)==='light') preferredTheme='light';
  } catch {}
  function showTheme(theme) {
    themeRoot.dataset.vuTheme=theme;
    document.querySelector('meta[name="theme-color"]').content=theme==='dark' ? '#000000' : '#f8f8f8';
    const action=theme==='dark' ? 'sáng' : 'tối';
    const label='Chuyển sang giao diện ' + action;
    for (const control of $$('button[data-vu-theme]')) {
      control.setAttribute('aria-label',label);
      control.title=label;
      $('.vu-theme-mark',control).textContent=theme==='dark' ? '◐' : '◑';
      const name=$('.vu-theme-name',control);
      if (name) name.textContent=theme==='dark' ? 'Sáng' : 'Tối';
    }
  }
  showTheme(preferredTheme);
  document.addEventListener('click',event=>{
    if (!event.target.closest('button[data-vu-theme]')) return;
    preferredTheme=preferredTheme==='dark'?'light':'dark';
    showTheme(preferredTheme);
    try { localStorage.setItem(themeStorageKey,preferredTheme); } catch {}
  });
  const screen = $('#screen');
  const entries = JSON.parse($('#vu-app-data').textContent);
  const byId = new Map(entries.map((entry,index) => [entry.id, {...entry,index}]));
  const editions = [
    {id:'partnership', name:'Buffett Partnership', years:'1957–1973'},
    {id:'berkshire', name:'Berkshire Hathaway', years:'1965–2024'},
    {id:'ngoai-nien-do', name:'Thư riêng và văn bản khác', years:'1967–2026'},
  ];
  const toId = new Map();
  let searchIndex;
  let searchRequest;
  const normalize = value => value.toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/[’']/g,'')
    .replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
  const storageKey = 'wb-archive-reading-position-v1';
  let active, currentTransition, lastLibrary = '#index', lastLibraryScroll = 0;
  let navigationVersion = 0;
  const pageSize = 12;
  const resumePositions = Object.create(null);
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || '{}');
    if (stored && typeof stored === 'object') {
      if (byId.has(stored.last)) resumePositions.last = stored.last;
      for (const id of byId.keys()) {
        if (Number.isFinite(stored[id]) && stored[id] >= 0) resumePositions[id] = stored[id];
      }
    }
  } catch { /* The reader can work without browser storage. */ }

  const series = id => editions.find(item => item.id === id)?.name || '';
  const counts = new Map(editions.map(ed => [ed.id,entries.filter(e => e.volume === ed.id).length]));
  function libraryUrl({t='', q='', decade='', mode='', layout='', page=1} = {}) {
    const params = new URLSearchParams();
    for (const [key,value] of Object.entries({t,q,decade,mode,layout,page:page > 1 ? page : ''})) {
      if (value) params.set(key,value);
    }
    return '#index' + (params.size ? '?' + params.toString() : '');
  }
  function parseRoute(hash) {
    const [raw, values = ''] = hash.slice(1).split('?');
    const params = new URLSearchParams(values);
    if (!raw || raw === 'bia') return {screen:'cover', hash:'#bia'};
    if (raw === 'nguon') return {screen:'about', hash};
    if (raw === 'tai-ve') return {screen:'library', hash};
    const volumeRoute = editions.some(edition => edition.id === raw);
    if (raw === 'index' || raw === 'ban-scan' || volumeRoute) {
      const volume = params.get('t');
      const mode = params.get('mode');
      const page = Number(params.get('page'));
      const decade = params.get('decade');
      return {screen:'library', hash,
        t:editions.some(edition => edition.id === volume) ? volume : (volumeRoute ? raw : ''),
        q:(params.get('q') || '').slice(0,160),
        decade:entries.some(entry => String(Math.floor(entry.year/10)*10) === decade) ? decade : '',
        mode:raw === 'ban-scan' ? 'scan' : (mode === 'scan' || mode === 'full' ? mode : ''),
        layout:params.get('layout') === 'cards' ? 'cards' : 'list',
        page:Number.isSafeInteger(page) && page > 0 ? page : 1};
    }
    const id = raw.startsWith('scan-') ? raw.slice(5) : raw;
    const ownerId = id.replace(/-(?:doc-start|section-local-\d+|prefix-table)$/, '');
    const entry = byId.get(id) || toId.get(id) || byId.get(ownerId);
    if (!entry) return {screen:'library', hash:'#index', t:'', q:'', decade:'', mode:'', layout:'list', page:1};
    return {screen:'reader', entry, target:id === entry.id ? '' : raw,
      original:raw.startsWith('scan-') || params.get('view') === 'source', hash,
      resume:params.get('resume') === '1'};
  }
  for (const entry of byId.values()) {
    for (const id of entry.anchors) toId.set(id, entry);
  }

  const fragmentMeta = entry => normalize([entry.year,entry.date,entry.title,series(entry.volume),'Warren Buffett'].join(' '));

  function loadSearchIndex() {
    if (searchIndex) return Promise.resolve();
    if (!searchRequest) {
      searchRequest = getArchiveResource('content/search.json', 'json').then(entries => {
        searchIndex = new Map(Object.entries(entries).map(([id, body]) => [id, normalize(body)]));
      }).finally(() => { searchRequest = undefined; });
    }
    return searchRequest;
  }

  function searchScore(entry, queryParts, rawQuery) {
    if (!queryParts.length) return 0;
    const head = fragmentMeta(entry);
    const body = searchIndex?.get(entry.id) || '';
    for (const token of queryParts) if (!head.includes(token) && !body.includes(token)) return -1;
    return (String(entry.year) === rawQuery ? 70 : 0) +
      (normalize(entry.title).includes(rawQuery) ? 30 : 0) +
      (head.includes(rawQuery) ? 12 : 0) + queryParts.filter(token => head.includes(token)).length;
  }
  function displayFlags(entry) {
    return [entry.full ? 'Toàn văn' : 'Ghi chú', ...(entry.scan ? ['Bản scan'] : [])].join(' · ');
  }
  function makeCard(entry, {direction, scan = false} = {}) {
    const card = anchor('', '#' + entry.id + (scan ? '?view=source' : ''),'vu-card');
    if (direction) {
      card.dataset.turn = direction;
      card.append(text('small',direction === 'prev' ? '← Thư trước' : 'Thư sau →'));
    } else {
      card.append(text('span',String(entry.year),'vu-card-year'));
    }
    card.append(text('span', entry.date === String(entry.year) ? (direction ? entry.date + ' · ' + series(entry.volume) : series(entry.volume)) : entry.date,'vu-card-date'),
      text('strong',entry.title,'vu-card-title'),text('span',displayFlags(entry),'vu-card-flags'));
    return card;
  }
  function renderCover() {
    show('vu-cover');
    const nav = $('.vu-collections',screen);
    for (const ed of editions) {
      const item = anchor('',libraryUrl({t:ed.id}));
      item.append(text('strong',ed.name),text('small',ed.years + ' · ' + counts.get(ed.id) + ' mục'));
      nav.append(item);
    }
    const saved=byId.get(resumePositions.last);
    if (saved) {
      const link=$('.vu-resume',screen);
      link.textContent='Đọc tiếp thư ' + saved.date;
      link.href='#' + saved.id + '?resume=1';
      link.hidden=false;
    }
  }
  function renderLibrary(route) {
    show('vu-library');
    const head=$('#vu-library-title',screen);
    if (route.mode === 'scan') head.textContent = 'Kho bản scan';
    $('.vu-archive-count',screen).textContent =
      entries.length + ' mục · ' + entries.filter(e => e.full).length + ' toàn văn · ' + entries.filter(e => e.scan).length + ' có bản scan';
    const form=$('.vu-filter',screen);
    const decades=[...new Set(entries.map(e=>Math.floor(e.year/10)*10))].sort();
    for (const decade of decades) form.elements.decade.add(new Option(decade + '–' + (decade+9),decade));
    form.elements.q.value=route.q;
    form.elements.decade.value=route.decade;
    form.elements.mode.value=route.mode;
    const collections=$('.vu-toc-collections',screen);
    for (const ed of [{id:'',name:'Tất cả'},...editions]) {
      const link=anchor('',libraryUrl({...route,t:ed.id,page:1}));
      link.append(text('span',ed.name),text('small',String(ed.id ? counts.get(ed.id) : entries.length)));
      if (ed.id === route.t) link.setAttribute('aria-current','true');
      collections.append(link);
    }
    const results=$('.vu-results',screen);
    const layoutButtons=$$('[data-layout]',screen).filter(el=>el.tagName === 'BUTTON');
    let updateVersion = 0;
    async function update(updateUrl = true) {
      const version = ++updateVersion;
      const q=normalize(route.q);
      if (q && !searchIndex) {
        results.setAttribute('aria-busy','true');
        $('.vu-results-count',screen).textContent = 'Đang tải nội dung tìm kiếm…';
        try {
          await loadSearchIndex();
        } catch {
          if (version === updateVersion && active === route) {
            results.removeAttribute('aria-busy');
            $('.vu-results-count',screen).textContent = 'Chưa tải được nội dung tìm kiếm. Hãy thử lại.';
          }
          return;
        }
      }
      if (version !== updateVersion || active !== route) return;
      results.removeAttribute('aria-busy');
      const parts=q ? q.split(' ') : [];
      const items=entries.filter(e=>(!route.t || route.t===e.volume) &&
        (!route.decade || Number(route.decade)===Math.floor(e.year/10)*10) &&
        (route.mode !== 'scan' || e.scan) && (route.mode !== 'full' || e.full))
        .map(e=>[e,searchScore(e,parts,q)]).filter(([,score])=>score>=0)
        .sort((a,b)=>b[1]-a[1]).map(([e])=>e);
      const pages=Math.ceil(items.length/pageSize);
      route.page=Math.min(route.page,Math.max(1,pages));
      const offset=(route.page-1)*pageSize;
      results.dataset.layout=route.layout;
      results.replaceChildren(...items.slice(offset,offset+pageSize).map(item=>makeCard(item,{scan:route.mode==='scan'})));
      if (!items.length) results.append(text('p','Không tìm thấy mục phù hợp. Hãy thử một năm khác hoặc bỏ bớt bộ lọc.','vu-empty'));
      $('.vu-results-count',screen).textContent=items.length
        ? 'Mục ' + (offset+1) + '–' + Math.min(offset+pageSize,items.length) + ' / ' + items.length
        : '0 mục';
      const pagination=$('.vu-pages',screen);
      pagination.replaceChildren();
      if (pages > 1) {
        for (let index=1;index<=pages;index++) {
          const button=text('button',String(index));button.type='button';
          button.setAttribute('aria-label','Trang ' + index);
          if (index===route.page) button.setAttribute('aria-current','page');
          button.onclick=()=> {
            route.page=index;
            update();
            results.firstElementChild?.focus({preventScroll:true});
            window.scrollTo({top:0,behavior:'instant'});
          };
          pagination.append(button);
        }
      }
      layoutButtons.forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.layout===route.layout)));
      for (let n=0;n<collections.children.length;n++) {
        const id=n?editions[n-1].id:'';
        collections.children[n].href=libraryUrl({...route,t:id,page:1});
      }
      if (updateUrl) {
        route.hash=libraryUrl(route);
        history.replaceState(null,'',route.hash);
      }
      lastLibrary=route.hash;
    }
    form.addEventListener('submit',event=> {
      event.preventDefault();
      update();
    });
    form.addEventListener('input',()=> {
      Object.assign(route,{q:form.elements.q.value,decade:form.elements.decade.value,mode:form.elements.mode.value,page:1});
      update();
    });
    for (const button of layoutButtons) button.addEventListener('click',()=> {route.layout=button.dataset.layout;update()});
    update(false);
  }
  function savePosition(route) {
    if (route?.screen !== 'reader' || route.original) return;
    resumePositions.last=route.entry.id;
    resumePositions[route.entry.id]=window.scrollY;
    try { localStorage.setItem(storageKey,JSON.stringify(resumePositions)); } catch {}
  }
  function button(label, pressed, callback) {
    const item=text('button',label);
    item.type='button';
    item.setAttribute('aria-pressed',String(pressed));
    item.addEventListener('click',callback);
    return item;
  }
  function makeStep(entry, direction) {
    const prev = direction === 'prev';
    const control = entry ? anchor('','#'+entry.id) : text('span','');
    control.append(text('span',prev?'←':'→'));
    control.append(text('b',prev?' Trước':' Sau'));
    if (entry) {
      control.dataset.turn=direction;
      control.setAttribute('aria-label',(prev?'Thư trước: ':'Thư sau: ') + entry.title);
    } else {
      control.setAttribute('aria-hidden','true');
      control.hidden=true;
    }
    return control;
  }
  function buildOriginal(entry) {
    const panel=document.createElement('section');
    panel.className='vu-source-panel';
    const title=text('h2','Bản gốc và tài liệu đối chiếu');title.tabIndex=-1;
    const heading=document.createElement('header');heading.className='vu-source-head';
    heading.append(text('p',entry.date + ' · ' + entry.title),title);
    panel.append(heading);
    const preferred = entry.scan ? entry.scan.preview : entry.links.find(item=>/\.pdf(?:$|#)/i.test(item.url))?.url;
    const actions=document.createElement('div');actions.className='vu-document-links';
    const options=[];
    if (entry.scan?.url && !entry.links.some(item=>item.url===entry.scan.url))
      options.push({url:entry.scan.url,label:'Mở bản scan'});
    if (entry.scan?.signature && !entry.links.some(item=>item.url===entry.scan.signature))
      options.push({url:entry.scan.signature,label:'Mở trang chữ ký'});
    options.push(...entry.links);
    for (const item of options) {
      const link=anchor(item.label,item.url,'vu-button');
      link.target='_blank';link.rel='noopener noreferrer';
      actions.append(link);
    }
    panel.append(actions);
    if (preferred) {
      panel.append(text('p',entry.scan?'Bản scan thư.':'PDF đối chiếu.'));
      const pdf=document.createElement('iframe');
      pdf.title='PDF đối chiếu: ' + entry.title;
      pdf.src=preferred;
      pdf.loading='lazy';
      pdf.referrerPolicy='no-referrer';
      panel.append(pdf);
    }
    return panel;
  }
  function renderReader(route) {
    const entry=route.entry;
    const getNeighbor = offset => {
      const target=entries[entry.index+offset];
      return target?.volume===entry.volume ? target : null;
    };
    const prev=getNeighbor(-1);
    const next=getNeighbor(1);
    const section=document.createElement('section');section.className='vu-reader';
    const toolbar=document.createElement('div');toolbar.className='vu-read-toolbar';
    const back=anchor('← Thư viện',lastLibrary,'vu-return');back.dataset.libraryReturn='1';
    const tabs=document.createElement('div');tabs.className='vu-read-tabs';tabs.setAttribute('role','group');
    tabs.setAttribute('aria-label','Tài liệu đang xem');
    tabs.append(button(entry.full?'Bản dịch':'Ghi chú',!route.original,()=>navigate('#'+entry.id+'?resume=1')),
      button('Bản gốc',route.original,()=>navigate('#'+entry.id+'?view=source')));
    const seq=document.createElement('nav');seq.className='vu-step';seq.setAttribute('aria-label','Chuyển thư');
    seq.append(makeStep(prev,'prev'), makeStep(next,'next'));
    const themeButton=document.createElement('button');
    themeButton.className='vu-theme vu-reader-theme';
    themeButton.type='button';
    themeButton.dataset.vuTheme='';
    const themeMark=text('span','◐','vu-theme-mark');
    themeMark.setAttribute('aria-hidden','true');
    themeButton.append(themeMark);
    seq.append(themeButton);
    const progress=document.createElement('div');progress.className='vu-progress';progress.setAttribute('aria-hidden','true');
    toolbar.append(back,tabs,seq,progress);
    const spread=document.createElement('div');spread.className='vu-spread';
    const chapterNav=document.createElement('aside');chapterNav.className='vu-chapter-nav';
    chapterNav.append(text('p',series(entry.volume),'vu-chapter-index'));
    const card=document.createElement('div');card.className='vu-read-card';
    if (route.original) {
      card.append(buildOriginal(entry));
    } else {
      const fragment=template('doc-'+entry.id).cloneNode(true);
      const originalTitle=$('.letter-main > h3',fragment);
      const mainTitle=text('h1',entry.title,'vu-document-title');
      mainTitle.id=originalTitle.id;
      mainTitle.tabIndex=-1;
      originalTitle.replaceWith(mainTitle);
      const meta=document.createElement('p');meta.className='vu-doc-meta';
      meta.append(text('strong',entry.date),text('span',displayFlags(entry)));
      mainTitle.before(meta);
      const body=$('.letter-fulltext',fragment);
      if (body) {
        const opening=$$('p',body).find(p=>/^(kính gửi|gửi (các|quý|những)|thưa (các|quý))/i.test(p.textContent.trim()));
        if (opening?.parentElement===body) {
          const intro=[...body.children].slice(0,[...body.children].indexOf(opening));
          if (intro.some(el=>el.matches('table')||$('table',el))) {
            if (!opening.id) opening.id=entry.id+'-doc-start';
            const details=document.createElement('details');
            details.className='vu-prefix-table';
            details.id=entry.id+'-prefix-table';
            details.append(text('summary','Bảng số liệu trước lời mở đầu'));
            body.insertBefore(details,intro[0]);
            details.append(...intro);
            const nav=document.createElement('p');
            nav.className='vu-jump-text';
            nav.append(anchor('Vào lời mở đầu','#'+opening.id));
            mainTitle.after(nav);
          }
        }
        const outlineItems=$$('h4,h5',body).map((heading,index)=>{
          if (!heading.id) heading.id=entry.id+'-section-local-'+index;
          return {id:heading.id,label:heading.textContent.trim()};
        }).filter(item=>item.label);
        if (outlineItems.length) {
          const outline=document.createElement('details');outline.className='vu-outline';
          outline.open=innerWidth>720;
          outline.append(text('summary','Trong thư này'));
          const chapterLinks=document.createElement('nav');
          chapterLinks.setAttribute('aria-label','Các phần trong thư');
          chapterLinks.append(...outlineItems.map(item=>anchor(item.label,'#'+item.id)));
          outline.append(chapterLinks);
          chapterNav.append(outline);
          const mobileOutline=outline.cloneNode(true);
          mobileOutline.open=false;
          mobileOutline.classList.add('vu-mobile-outline');
          mainTitle.after(mobileOutline);
        }
      }
      card.append(fragment);
    }
    const neighbors=document.createElement('nav');neighbors.className='vu-neighbors';neighbors.setAttribute('aria-label','Đọc thư liền kề');
    if (prev) neighbors.append(makeCard(prev,{direction:'prev'}));
    if (next) neighbors.append(makeCard(next,{direction:'next'}));
    if (prev || next) card.append(neighbors);
    spread.append(chapterNav,card);
    section.append(toolbar,spread);
    screen.replaceChildren(section);
  }
  function updateProgress() {
    const progress=$('.vu-progress',screen);
    if (!progress || active.original) return;
    const max=Math.max(1,document.documentElement.scrollHeight-innerHeight);
    progress.style.transform='scaleX('+Math.min(1,Math.max(0,scrollY/max))+')';
  }
  function syncNav(route) {
    const library=$('.vu-bar a[href="#index"]');
    const scan=$('.vu-bar a[href="#ban-scan"]');
    const download = $('.vu-bar a[href="#tai-ve"]');
    [library, scan, download].filter(Boolean).forEach(link => link.removeAttribute('aria-current'));
    if (route.screen==='library' || route.screen==='reader') {
      (route.mode==='scan'?scan:library).setAttribute('aria-current','page');
    } else if (route.screen==='download') {
      download.setAttribute('aria-current','page');
    }
  }
  function rememberHistoryPosition() {
    if (!active || (location.hash || '#bia') !== active.hash) return;
    history.replaceState({scroll:window.scrollY},'');
  }
  function showRoute(route,{focus=true,returning=false,restoreScroll=null}={}) {
    active=route;
    document.body.dataset.route=route.screen;
    syncNav(route);
    if (route.screen==='cover') renderCover();
    else if (route.screen==='library') renderLibrary(route);
    else if (route.screen==='about') show('vu-about');
    else if (route.screen==='download') show('vu-download');
    else renderReader(route);
    showTheme(preferredTheme);
    document.title = route.screen === 'reader' ? route.entry.title + ' · Warren Buffett'
      : route.screen === 'download' ? 'Tải ebook · Thư của Warren Buffett' : 'Warren Buffett · Ấn bản đọc';
    const saved=route.resume?Number(resumePositions[route.entry?.id])||0:0;
    window.scrollTo({top:returning?lastLibraryScroll:saved,behavior:'instant'});
    const target=route.target&&document.getElementById(route.target);
    if (target) reveal(target);
    if (restoreScroll !== null) window.scrollTo({top:restoreScroll,behavior:'instant'});
    if (focus && !target) ($('h1[tabindex="-1"],h2[tabindex="-1"]',screen)||screen).focus({preventScroll:true});
    updateProgress();
  }
  async function navigate(hash,{turn='',push=true,returning=false,focus=true,restoreScroll=null}={}) {
    const version = ++navigationVersion;
    screen.removeAttribute('aria-busy');
    if (active?.hash===hash && !returning && !$('.vu-load-message',screen)) return;
    if (currentTransition) currentTransition.skipTransition();
    if (active?.screen==='library') lastLibraryScroll=scrollY;
    savePosition(active);
    const route=parseRoute(hash);
    const direction=turn || (route.screen==='reader' && active?.screen==='reader' && active.entry.id!==route.entry.id
      ? (route.entry.index>active.entry.index?'next':'prev') : '');
    if (push) {
      rememberHistoryPosition();
      history.pushState(null,'',route.hash);
    }
    if (route.screen === 'reader' && !route.original) {
      screen.setAttribute('aria-busy','true');
      if (!active) {
        const loading = text('p','Đang mở thư…','vu-load-message');
        loading.setAttribute('role','status');
        screen.replaceChildren(loading);
      }
      try {
        await loadLetter(route.entry);
      } catch {
        if (version !== navigationVersion) return;
        screen.removeAttribute('aria-busy');
        const failure = text('div','','vu-load-message');
        const message = text('p','Chưa tải được thư.');
        message.setAttribute('role','status');
        const retry = text('button','Thử lại');
        retry.type = 'button';
        retry.addEventListener('click',() => navigate(hash,{push:false}));
        failure.append(message,retry,anchor('Về thư viện',lastLibrary,'vu-button'));
        screen.replaceChildren(failure);
        return;
      }
    }
    if (version !== navigationVersion) return;
    screen.removeAttribute('aria-busy');
    const display = () => {
      if (version === navigationVersion) showRoute(route,{returning,focus,restoreScroll});
    };
    if (direction && document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.documentElement.dataset.turn=direction;
      currentTransition=document.startViewTransition(display);
      const transition=currentTransition;
      transition.finished.catch(()=>{}).finally(()=>{
        if (currentTransition===transition) {
          delete document.documentElement.dataset.turn;currentTransition=null;
        }
      });
    } else display();
  }
  function reveal(target) {
    let parent=target.closest('details');
    while (parent) {
      parent.open=true;
      parent=parent.parentElement?.closest('details');
    }
    target.scrollIntoView({block:'start',behavior:'instant'});
  }
  function followInLetter(hash,push=true,restoreScroll=null) {
    if (active?.screen!=='reader' || active.original) return false;
    const target=document.getElementById(hash.slice(1));
    if (!target || target.closest('article')?.id !== active.entry.id || target.id===active.entry.id) return false;
    ++navigationVersion;
    currentTransition?.skipTransition();
    screen.removeAttribute('aria-busy');
    if (push && location.hash !== hash) {
      rememberHistoryPosition();
      history.pushState(null,'',hash);
    }
    active.hash=hash;
    reveal(target);
    if (restoreScroll !== null) window.scrollTo({top:restoreScroll,behavior:'instant'});
    if (!target.matches('a,button,input,select')) target.tabIndex=-1;
    target.focus({preventScroll:true});
    updateProgress();
    return true;
  }
  document.addEventListener('click',event=>{
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link=event.target.closest('a[href^="#"]');
    if (!link) return;
    const hash=link.getAttribute('href');
    if (hash==='#screen') {event.preventDefault();screen.focus();return}
    event.preventDefault();
    if (followInLetter(hash)) return;
    navigate(hash,{turn:link.dataset.turn||'',returning:link.dataset.libraryReturn==='1'});
  });
  const handleHistory=()=>{
    const hash = location.hash || '#bia';
    if (active?.hash === hash && !$('.vu-load-message',screen)) return;
    const saved = history.state?.scroll;
    const restoreScroll = Number.isFinite(saved) && saved >= 0 ? saved : null;
    if (followInLetter(hash,false,restoreScroll)) return;
    navigate(hash,{push:false,returning:hash===lastLibrary,restoreScroll});
  };
  window.addEventListener('popstate',handleHistory);
  window.addEventListener('hashchange',handleHistory);
  window.addEventListener('scroll',updateProgress,{passive:true});
  window.addEventListener('pagehide',()=>savePosition(active));
  document.addEventListener('keydown',event=>{
    if (event.key==='/' && !event.target.closest('input,textarea,select,[contenteditable]') && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      const focusSearch = () => $('.vu-search input',screen)?.focus();
      if (active?.screen==='library') focusSearch();
      else navigate(lastLibrary).then(focusSearch);
    }
  });
  if ('scrollRestoration' in history) history.scrollRestoration='manual';
  navigate(location.hash||'#bia',{push:false,focus:false});
})();
