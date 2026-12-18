import { copy } from './i18n.js?v=20261218';
import { createStore, shrinkImage, CATEGORIES, LIMITS, BoardError } from './store.js?v=20261218';

const storageKey = 'playtstudio-language';
const policyText = { ko: '약관 및 정책', en: 'Terms & policies', ja: '規約・ポリシー', 'zh-TW': '條款與政策' };
const $ = (query) => document.querySelector(query);
const view = $('#view');
const sheet = $('#sheet');
const sheetBody = $('#sheet-body');
const viewer = $('#viewer');
const toast = $('#toast');
const accountButton = $('#account-button');
const selector = $('#language-select');
let locale = 'ko';
let words = copy.ko;
let store = { mode: 'wait' };
let user = null;
let authReady = false;
let renderToken = 0;
const supported = (value) => Object.hasOwn(copy, value || '');

/* Builds an element. Text always goes in as text, never as HTML, so posts cannot inject markup. */
function h(tag, props = {}, ...children) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === false || value == null) continue;
    if (key === 'class') element.className = value;
    else if (key === 'text') element.textContent = value;
    else if (key.startsWith('on')) element.addEventListener(key.slice(2), value);
    else if (key in element && key !== 'list') element[key] = value;
    else element.setAttribute(key, value);
  }
  element.append(...children.flat().filter((child) => child != null && child !== false));
  return element;
}
const button = (label, onclick, className = 'plain-button', props = {}) => h('button', { type: 'button', class: className, text: label, onclick, ...props });

function detectLanguage() {
  const requested = new URL(location.href).searchParams.get('lang');
  if (supported(requested)) return requested;
  try {
    const saved = localStorage.getItem(storageKey);
    if (supported(saved)) return saved;
  } catch { /* Optional preference. */ }
  for (const language of navigator.languages || [navigator.language]) {
    const base = language.toLowerCase().split('-')[0];
    if (base === 'zh') return 'zh-TW';
    if (supported(base)) return base;
  }
  return 'ko';
}

function when(time) {
  const date = new Date(time);
  const sameDay = date.toDateString() === new Date().toDateString();
  return new Intl.DateTimeFormat(locale, sameDay ? { hour: '2-digit', minute: '2-digit' } : { year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}
const timeTag = (time) => h('time', { dateTime: new Date(time).toISOString(), text: when(time) });

let toastTimer;
function say(message) {
  toast.textContent = message;
  toast.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('is-on'), 3600);
}
const explain = (error) => say(words.errors[error instanceof BoardError ? error.code : 'network'] || words.errors.network);
/* Runs an action, disabling its button meanwhile so a double click cannot post twice. */
async function run(trigger, work) {
  if (trigger) trigger.disabled = true;
  try { return await work(); } catch (error) { explain(error); return undefined; } finally { if (trigger) trigger.disabled = false; }
}

/* ---------- Dialogs ---------- */
function openSheet(title, ...content) {
  sheetBody.replaceChildren(h('h2', { id: 'sheet-title', text: title }), ...content);
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}
function confirmSheet(title, text) {
  return new Promise((resolve) => {
    const finish = (answer) => { sheet.close(); resolve(answer); };
    sheet.addEventListener('close', () => resolve(false), { once: true });
    openSheet(title, h('p', { text }), h('div', { class: 'sheet-actions' }, button(words.ok, () => finish(true), 'seal-button'), button(words.cancel, () => finish(false))));
  });
}
function reasonSheet(title, intro) {
  return new Promise((resolve) => {
    const input = h('textarea', { rows: 3, maxLength: LIMITS.reason, required: true, id: 'reason-input' });
    const form = h('form', { class: 'sheet-form', onsubmit: (event) => { event.preventDefault(); const value = input.value.trim(); if (!value) return; sheet.close(); resolve(value); } },
      h('label', { for: 'reason-input', text: words.reason }), input,
      h('div', { class: 'sheet-actions' }, h('button', { class: 'seal-button', type: 'submit', text: words.ok }), button(words.cancel, () => sheet.close())));
    sheet.addEventListener('close', () => resolve(null), { once: true });
    openSheet(title, h('p', { text: intro }), form);
    input.focus();
  });
}
function rulesSheet(after) {
  openSheet(words.rulesTitle, h('ol', { class: 'rules' }, words.rules.map((rule) => h('li', { text: rule }))),
    h('div', { class: 'sheet-actions' }, button(words.rulesClose, () => (after ? after() : sheet.close()), 'seal-button')));
}
function nickSheet() {
  const input = h('input', { id: 'nick-input', type: 'text', maxLength: LIMITS.nickMax, minLength: LIMITS.nickMin, required: true, autocomplete: 'off' });
  const agree = h('input', { id: 'nick-agree', type: 'checkbox', required: true });
  const submit = h('button', { class: 'seal-button', type: 'submit', text: words.start });
  const form = h('form', { class: 'sheet-form', onsubmit: (event) => {
    event.preventDefault();
    run(submit, async () => { await store.setNick(input.value.trim()); sheet.close(); });
  } },
    h('label', { for: 'nick-input', text: words.nick }), input,
    h('label', { class: 'check' }, agree, h('span', { text: words.agree })),
    button(words.seeRules, () => rulesSheet(nickSheet), 'link-button'),
    h('div', { class: 'sheet-actions' }, submit, button(words.cancel, () => sheet.close())));
  openSheet(words.nickTitle, h('p', { text: words.nickIntro }), form);
  input.focus();
}
function accountSheet() {
  const items = [h('p', { class: 'account-name' }, h('strong', { text: user.nick || '—' }), user.isAdmin && h('span', { class: 'tag staff', text: words.staff }))];
  if (user.banned) items.push(h('p', { class: 'warn', text: words.bannedNote }));
  items.push(h('p', { class: 'account-id' }, h('span', { text: `${words.myId}: ` }), h('code', { text: user.uid })));
  const actions = h('div', { class: 'sheet-actions' },
    button(words.copyId, async () => { try { await navigator.clipboard.writeText(user.uid); say(words.copied); } catch { /* The number is visible to copy by hand. */ } }),
    user.isAdmin && button(words.admin, () => { sheet.close(); location.hash = '#/admin'; }),
    button(words.logout, async () => { sheet.close(); await store.signOut(); }, 'seal-button'));
  openSheet(words.account, ...items, actions);
}
/* Returns true when the visitor may write; otherwise starts sign-in or the name step. */
async function ready() {
  if (!user) { await run(null, () => store.signIn()); return false; }
  if (!user.nick) { nickSheet(); return false; }
  if (user.banned) { say(words.errors.banned); return false; }
  return true;
}

/* ---------- Small pieces ---------- */
const catTag = (cat) => h('span', { class: `tag cat-${cat}`, text: words.cats[cat] || cat });
const author = (item) => h('span', { class: 'author' }, h('span', { text: item.nick }), item.staff && h('span', { class: 'tag staff', text: words.staff }));
const canManage = (item) => !!user && (user.isAdmin || item.uid === user.uid);
const safeImage = (data) => (typeof data === 'string' && data.startsWith('data:image/') ? data : '');

function postRow(post, pinned = false) {
  const thumb = safeImage(post.thumb);
  return h('li', { class: pinned ? 'post-item is-pinned' : 'post-item' },
    h('a', { class: 'post-row', href: `#/p/${post.id}` },
      h('span', { class: 'post-main' },
        h('span', { class: 'post-tags' }, pinned && h('span', { class: 'tag pin', text: words.pinned }), catTag(post.cat), post.hidden && h('span', { class: 'tag hidden-tag', text: words.hiddenTag })),
        h('span', { class: 'post-title', text: post.title }),
        h('span', { class: 'post-meta' }, author(post), timeTag(post.createdAt),
          h('span', { class: 'count', title: words.likes, text: `♥ ${post.likes}` }), h('span', { class: 'count', title: words.comments, text: `✎ ${post.comments}` }))),
      thumb && h('img', { class: 'post-thumb', src: thumb, alt: words.hasImage, loading: 'lazy' })));
}

/* ---------- List ---------- */
async function showList(cat) {
  const token = renderToken;
  const tabs = h('div', { class: 'tabs', role: 'group', 'aria-label': words.category },
    ['all', ...CATEGORIES].map((key) => h('a', { class: key === cat ? 'tab is-on' : 'tab', href: key === 'all' ? '#/' : `#/c/${key}`, 'aria-current': key === cat ? 'page' : null, text: words.cats[key] })));
  const tools = h('div', { class: 'tools' },
    user?.isAdmin && h('a', { class: 'plain-button on-wood', href: '#/admin', text: words.admin }),
    button(words.write, async () => { if (await ready()) location.hash = '#/write'; }, 'seal-button'));
  const list = h('ul', { class: 'post-list' });
  const moreButton = button(words.more, () => load(), 'plain-button on-wood more');
  moreButton.hidden = true;
  const note = h('p', { class: 'forum-wait', text: words.loading });
  view.replaceChildren(h('div', { class: 'forum-head' }, tabs, tools), list, note, moreButton);
  let cursor;
  let count = 0;
  async function load() {
    const page = await run(moreButton, () => store.listPosts({ cat: cat === 'all' ? null : cat, cursor }));
    if (token !== renderToken) return;
    if (!page) { note.textContent = count ? '' : words.errors.network; return; }
    cursor = page.cursor;
    count += page.items.length;
    list.append(...page.items.filter((post) => !(cat === 'all' && post.pinned)).map((post) => postRow(post)));
    moreButton.hidden = page.done;
    note.textContent = count || list.children.length ? '' : words.empty;
  }
  if (cat === 'all') {
    const pinned = await run(null, () => store.listPinned());
    if (token !== renderToken) return;
    list.append(...(pinned || []).map((post) => postRow(post, true)));
  }
  await load();
}

/* ---------- Detail ---------- */
async function showPost(id) {
  const token = renderToken;
  view.replaceChildren(h('p', { class: 'forum-wait', text: words.loading }));
  const post = await run(null, () => store.getPost(id));
  if (token !== renderToken) return;
  const back = h('a', { class: 'plain-button on-wood', href: '#/', text: words.list });
  if (!post) { view.replaceChildren(h('div', { class: 'forum-head' }, back), h('p', { class: 'forum-wait', text: words.notFound })); return; }

  const likeButton = button('', async () => {
    if (!(await ready())) return;
    const liked = await run(likeButton, () => store.toggleLike(post.id));
    if (liked === undefined) return;
    post.likes += liked ? 1 : -1; post.liked = liked; paintLike();
  }, 'like-button');
  const paintLike = () => { likeButton.textContent = `♥ ${post.liked ? words.liked : words.like} ${post.likes}`; likeButton.setAttribute('aria-pressed', String(!!post.liked)); };
  paintLike();

  const actions = h('div', { class: 'post-actions' }, likeButton);
  if (canManage(post)) {
    actions.append(h('a', { class: 'plain-button', href: `#/edit/${post.id}`, text: words.edit }),
      button(words.remove, async (event) => {
        if (!(await confirmSheet(words.remove, words.confirmDelete))) return;
        await run(event.target, async () => { await store.deletePost(post); say(words.deleted); location.hash = '#/'; });
      }));
  }
  if (!user || user.uid !== post.uid) {
    actions.append(button(words.report, async () => {
      if (!(await ready())) return;
      const reason = await reasonSheet(words.reportTitle, words.reportIntro);
      if (reason) await run(null, async () => { await store.report({ post, reason }); say(words.reportDone); });
    }));
  }
  const staffBar = user?.isAdmin && h('div', { class: 'staff-bar' }, h('span', { class: 'tag staff', text: words.staff }),
    button(post.hidden ? words.unhide : words.hide, async (event) => {
      if (!post.hidden && !(await confirmSheet(words.hide, words.confirmHide))) return;
      await run(event.target, async () => { await store.setHidden(post.id, !post.hidden); say(words.done); route(); });
    }),
    button(post.pinned ? words.unpin : words.pin, (event) => run(event.target, async () => { await store.setPinned(post.id, !post.pinned); say(words.done); route(); })),
    post.uid !== user.uid && button(words.banUser, async () => {
      const reason = await reasonSheet(words.banTitle, words.banIntro);
      if (reason) await run(null, async () => { await store.ban(post.uid, post.nick, reason); say(words.banDone); });
    }));

  const images = (post.images || []).map(safeImage).filter(Boolean).map((data) => h('button', { type: 'button', class: 'post-image', 'aria-label': words.images, onclick: () => { $('#viewer-image').src = data; viewer.showModal(); } }, h('img', { src: data, alt: '', loading: 'lazy' })));
  const commentList = h('ul', { class: 'comment-list' });
  const commentCount = h('span', { text: String(post.comments) });

  const article = h('article', { class: 'post-paper' },
    h('header', { class: 'post-header' },
      h('p', { class: 'post-tags' }, post.pinned && h('span', { class: 'tag pin', text: words.pinned }), catTag(post.cat), post.hidden && h('span', { class: 'tag hidden-tag', text: words.hiddenTag })),
      h('h2', { text: post.title }),
      h('p', { class: 'post-meta' }, author(post), timeTag(post.createdAt), post.updatedAt - post.createdAt > 60000 && h('span', { text: words.edited }))),
    h('p', { class: 'post-body', text: post.body }),
    images.length ? h('div', { class: 'post-images' }, images) : null,
    actions, staffBar,
    h('section', { class: 'comments', 'aria-labelledby': 'comments-title' },
      h('h3', { id: 'comments-title' }, h('span', { text: `${words.comments} ` }), commentCount), commentList, commentForm()));
  view.replaceChildren(h('div', { class: 'forum-head' }, back), article);
  await loadComments();

  async function loadComments() {
    const comments = await run(null, () => store.listComments(post.id));
    if (token !== renderToken || !comments) return;
    commentCount.textContent = String(comments.length);
    commentList.replaceChildren(...(comments.length ? comments.map(commentItem) : [h('li', { class: 'comment-empty', text: words.noComments })]));
  }
  function commentItem(comment) {
    if (comment.deleted) return h('li', { class: 'comment is-deleted', text: words.commentDeleted });
    return h('li', { class: 'comment' },
      h('p', { class: 'post-meta' }, author(comment), timeTag(comment.createdAt)),
      h('p', { class: 'comment-body', text: comment.body }),
      h('p', { class: 'comment-tools' },
        canManage(comment) && button(words.remove, async (event) => {
          if (!(await confirmSheet(words.remove, words.confirmDeleteComment))) return;
          await run(event.target, async () => { await store.deleteComment(post.id, comment.id); await loadComments(); });
        }, 'link-button'),
        (!user || user.uid !== comment.uid) && button(words.report, async () => {
          if (!(await ready())) return;
          const reason = await reasonSheet(words.reportTitle, words.reportIntro);
          if (reason) await run(null, async () => { await store.report({ post, comment, reason }); say(words.reportDone); });
        }, 'link-button'),
        user?.isAdmin && comment.uid !== user.uid && button(words.banUser, async () => {
          const reason = await reasonSheet(words.banTitle, words.banIntro);
          if (reason) await run(null, async () => { await store.ban(comment.uid, comment.nick, reason); say(words.banDone); });
        }, 'link-button')));
  }
  function commentForm() {
    if (!user || !user.nick) return h('p', { class: 'comment-login' }, button(words.commentLogin, () => ready(), 'link-button'));
    if (user.banned) return h('p', { class: 'warn', text: words.bannedNote });
    const input = h('textarea', { rows: 3, maxLength: LIMITS.comment, required: true, placeholder: words.commentPlaceholder, 'aria-label': words.commentPlaceholder });
    const submit = h('button', { class: 'seal-button', type: 'submit', text: words.commentSubmit });
    return h('form', { class: 'comment-form', onsubmit: (event) => {
      event.preventDefault();
      const body = input.value.trim();
      if (!body) return;
      run(submit, async () => { await store.addComment(post.id, body); input.value = ''; await loadComments(); });
    } }, input, submit);
  }
}

/* ---------- Write / edit ---------- */
async function showEditor(id, startCat) {
  const token = renderToken;
  if (!user || !user.nick || user.banned) { location.hash = '#/'; return; }
  let post = null;
  if (id) {
    view.replaceChildren(h('p', { class: 'forum-wait', text: words.loading }));
    post = await run(null, () => store.getPost(id));
    if (token !== renderToken) return;
    if (!post || !canManage(post)) { location.hash = '#/'; return; }
  }
  const picked = []; // { data, thumb }
  const cats = CATEGORIES.filter((cat) => cat !== 'notice' || user.isAdmin);
  const category = h('select', { id: 'post-cat' }, cats.map((cat) => h('option', { value: cat, text: words.cats[cat], selected: (post?.cat || (cats.includes(startCat) ? startCat : 'free')) === cat })));
  const title = h('input', { id: 'post-title', type: 'text', maxLength: LIMITS.title, required: true, autocomplete: 'off', value: post?.title || '' });
  const body = h('textarea', { id: 'post-body', rows: 10, maxLength: LIMITS.body, required: true, value: post?.body || '' });
  const pin = h('input', { type: 'checkbox', checked: !!post?.pinned });
  const previews = h('ul', { class: 'previews' });
  const file = h('input', { id: 'post-images', type: 'file', accept: 'image/jpeg,image/png,image/webp,image/gif', multiple: true, class: 'sr-only' });
  const paint = () => previews.replaceChildren(...picked.map((image, index) => h('li', {}, h('img', { src: image.data, alt: '' }),
    h('button', { type: 'button', class: 'remove-image', 'aria-label': words.removeImage, text: '×', onclick: () => { picked.splice(index, 1); paint(); } }))));
  file.addEventListener('change', async () => {
    for (const item of [...file.files]) {
      if (picked.length >= LIMITS.images) { say(words.errors['image-count']); break; }
      try { picked.push(await shrinkImage(item)); paint(); } catch (error) { explain(error); }
    }
    file.value = '';
  });
  const submit = h('button', { class: 'seal-button', type: 'submit', text: post ? words.save : words.submit });
  const form = h('form', { class: 'post-paper editor', onsubmit: (event) => {
    event.preventDefault();
    const value = { cat: category.value, title: title.value.trim(), body: body.value.trim(), pinned: user.isAdmin ? pin.checked : false };
    if (!value.title || !value.body) { say(words.errors.empty); return; }
    run(submit, async () => {
      if (post) { await store.updatePost(post.id, value); say(words.saved); location.hash = `#/p/${post.id}`; return; }
      const newId = await store.createPost({ ...value, images: picked.map((image) => image.data), thumb: picked[0]?.thumb || '' });
      say(words.posted);
      location.hash = `#/p/${newId}`;
    });
  } },
    h('h2', { text: post ? words.edit : words.write }),
    h('label', { for: 'post-cat', text: words.category }), category,
    h('label', { for: 'post-title', text: words.title }), title,
    h('label', { for: 'post-body', text: words.body }), body,
    post
      ? h('p', { class: 'hint', text: words.editNoImages })
      : h('div', { class: 'image-field' }, h('label', { for: 'post-images', class: 'plain-button file-button', text: words.addImage }), file, h('p', { class: 'hint', text: words.imagesHint }), previews),
    user.isAdmin && h('label', { class: 'check' }, pin, h('span', { text: words.pinThis })),
    h('div', { class: 'sheet-actions' }, submit, h('a', { class: 'plain-button', href: post ? `#/p/${post.id}` : '#/', text: words.cancel })),
    h('p', { class: 'hint' }, button(words.seeRules, () => rulesSheet(), 'link-button')));
  view.replaceChildren(form);
  title.focus();
}

/* ---------- Staff ---------- */
async function showAdmin() {
  const token = renderToken;
  if (!user?.isAdmin) { location.hash = '#/'; return; }
  view.replaceChildren(h('p', { class: 'forum-wait', text: words.loading }));
  const [reports, hidden, banned] = await Promise.all([run(null, () => store.listReports()), run(null, () => store.listPosts({ hidden: true })), run(null, () => store.listBanned())]);
  if (token !== renderToken) return;
  const section = (title, items, emptyText) => h('section', { class: 'post-paper admin-block' }, h('h2', { text: title }), items?.length ? h('ul', { class: 'admin-list' }, items) : h('p', { class: 'hint', text: emptyText }));
  const again = () => route();
  view.replaceChildren(
    h('div', { class: 'forum-head' }, h('a', { class: 'plain-button on-wood', href: '#/', text: words.list }),
      h('div', { class: 'tools' }, button(words.writeNotice, () => { location.hash = '#/write/notice'; }, 'seal-button'))),
    section(words.adminReports, (reports || []).map((report) => h('li', {},
      h('p', { class: 'post-meta' }, timeTag(report.createdAt), h('span', { text: `${words.reportBy}: ${report.nick}` }), h('span', { text: `${words.target}: ${report.targetNick}` })),
      h('p', { class: 'admin-reason', text: report.reason }),
      h('p', { class: 'admin-quote', text: `「${report.postTitle}」 ${report.excerpt}` }),
      h('div', { class: 'sheet-actions' }, h('a', { class: 'plain-button', href: `#/p/${report.postId}`, text: words.openPost }),
        button(words.closeReport, (event) => run(event.target, async () => { await store.closeReport(report.id); again(); }))))), words.noReports),
    section(words.adminHidden, (hidden?.items || []).map((post) => h('li', {},
      h('p', { class: 'post-meta' }, author(post), timeTag(post.createdAt)), h('p', { class: 'admin-reason', text: post.title }),
      h('div', { class: 'sheet-actions' }, h('a', { class: 'plain-button', href: `#/p/${post.id}`, text: words.openPost }),
        button(words.unhide, (event) => run(event.target, async () => { await store.setHidden(post.id, false); again(); }))))), words.noHidden),
    section(words.adminBanned, (banned || []).map((entry) => h('li', {},
      h('p', { class: 'post-meta' }, h('strong', { text: entry.nick }), timeTag(entry.at)), h('p', { class: 'admin-reason', text: entry.reason }),
      h('div', { class: 'sheet-actions' }, button(words.unban, (event) => run(event.target, async () => { await store.unban(entry.uid); again(); }))))), words.noBanned));
}

/* ---------- Routing ---------- */
function route() {
  renderToken += 1;
  if (sheet.open) sheet.close();
  if (store.mode === 'wait') return;
  if (store.mode === 'off') {
    view.replaceChildren(h('div', { class: 'post-paper closed' }, h('h2', { text: words.offTitle }), h('p', { text: words.offBody }), h('a', { class: 'seal-button', href: `../?lang=${locale}`, text: words.back })));
    return;
  }
  if (!authReady) return;
  const [, kind, value] = location.hash.split('/');
  if (kind === 'p' && value) showPost(value);
  else if (kind === 'write') showEditor(null, value);
  else if (kind === 'edit' && value) showEditor(value);
  else if (kind === 'admin') showAdmin();
  else showList(kind === 'c' && CATEGORIES.includes(value) ? value : 'all');
  window.scrollTo({ top: 0 });
}

function paintAccount() {
  accountButton.hidden = store.mode === 'off' || store.mode === 'wait' || !authReady;
  accountButton.textContent = user ? (user.nick || words.account) : words.loginGoogle;
}
function paintDemo() {
  const bar = $('#demo-bar');
  bar.hidden = store.mode !== 'demo';
  if (bar.hidden) return;
  const toggle = h('input', { type: 'checkbox', checked: !!user?.isAdmin, disabled: !user, onchange: () => store.setDemoAdmin(toggle.checked) });
  bar.replaceChildren(h('span', { text: words.demo }), h('label', { class: 'check' }, toggle, h('span', { text: words.demoAdmin })),
    button(words.demoReset, async () => { await store.reset(); location.hash = '#/'; route(); }, 'link-button'));
}

function applyLanguage(next, updateUrl = false) {
  locale = supported(next) ? next : 'ko';
  words = copy[locale];
  document.documentElement.lang = locale;
  document.title = words.pageTitle;
  $('meta[name="description"]').content = words.description;
  selector.value = locale;
  document.querySelectorAll('[data-text]').forEach((element) => { element.textContent = element.dataset.text === 'policy' ? policyText[locale] : words[element.dataset.text]; });
  document.querySelectorAll('[data-label]').forEach((element) => { element.setAttribute('aria-label', words[element.dataset.label]); });
  document.querySelectorAll('[data-back]').forEach((element) => { element.href = `../?lang=${locale}`; });
  if (updateUrl) {
    try { localStorage.setItem(storageKey, locale); } catch { /* Optional preference. */ }
    const url = new URL(location.href);
    url.searchParams.set('lang', locale);
    history.replaceState(null, '', url);
  }
  paintAccount(); paintDemo(); route();
}

accountButton.addEventListener('click', () => (user ? (user.nick ? accountSheet() : nickSheet()) : run(accountButton, () => store.signIn())));
$('#rules-link').addEventListener('click', () => rulesSheet());
sheet.addEventListener('click', (event) => { if (event.target === sheet) sheet.close(); });
viewer.addEventListener('click', () => viewer.close());
selector.addEventListener('change', () => applyLanguage(selector.value, true));
window.addEventListener('hashchange', route);

applyLanguage(detectLanguage());
try {
  store = await createStore(window.HeroBoardConfig);
} catch (error) {
  console.error(error);
  store = { mode: 'off' };
}
if (store.mode === 'off') { paintAccount(); route(); } else {
  store.onAuth((next) => {
    const first = !authReady;
    const changed = first || next?.uid !== user?.uid || next?.nick !== user?.nick || next?.isAdmin !== user?.isAdmin;
    user = next; authReady = true;
    paintAccount(); paintDemo();
    if (changed) route();
    if (user && !user.nick && !first) nickSheet();
  });
}
