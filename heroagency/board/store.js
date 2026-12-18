/* Data layer of the adventurer board. Two back ends share one interface:
   - firebase: Google sign-in + Firestore (posts, comments, likes, reports, bans). Images are
     shrunk in the browser and kept in Firestore too, so no paid storage plan is needed.
   - demo: this browser's localStorage, used on localhost while no Firebase project is set.
   Every time value handed to the page is a millisecond number. */

export const CATEGORIES = ['notice', 'free', 'guide', 'question', 'bug', 'show'];
export const LIMITS = { title: 80, body: 5000, comment: 1000, images: 4, nickMin: 2, nickMax: 12, reason: 300, page: 15 };
const RESERVED = /(admin|staff|playt|operator|운영|관리자|매니저|\bgm\b)/i;

export class BoardError extends Error {
  constructor(code) { super(code); this.code = code; }
}

export function checkNick(nick, isAdmin = false) {
  if (!new RegExp(`^\\S{${LIMITS.nickMin},${LIMITS.nickMax}}$`, 'u').test(nick)) throw new BoardError('nick-format');
  if (!isAdmin && RESERVED.test(nick)) throw new BoardError('nick-reserved');
}

/* Shrinks a picked image to a JPEG data URL small enough for one Firestore document. */
export async function shrinkImage(file, maxSide = 1280, maxLength = 700000) {
  if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) throw new BoardError('image-type');
  let bitmap;
  try { bitmap = await createImageBitmap(file); } catch { throw new BoardError('image-type'); }
  const draw = (side, quality) => {
    const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff'; // Transparent PNG areas would turn black in JPEG.
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', quality);
  };
  let data = '';
  for (const [side, quality] of [[maxSide, .85], [maxSide, .7], [1024, .7], [800, .65], [640, .6]]) {
    data = draw(side, quality);
    if (data.length <= maxLength) break;
  }
  if (data.length > maxLength) throw new BoardError('image-size');
  const thumb = draw(320, .7);
  bitmap.close?.();
  return { data, thumb };
}

export async function createStore(config) {
  if (config?.firebase) return firebaseStore(config.firebase);
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  return local ? demoStore() : { mode: 'off' };
}

/* ---------- Firebase ---------- */
async function firebaseStore(settings) {
  const base = 'https://www.gstatic.com/firebasejs/10.14.1/';
  const [{ initializeApp }, A, F] = await Promise.all([
    import(`${base}firebase-app.js`), import(`${base}firebase-auth.js`), import(`${base}firebase-firestore.js`)
  ]);
  const app = initializeApp(settings);
  const auth = A.getAuth(app);
  const db = F.getFirestore(app);
  const listeners = new Set();
  let user = null;
  let ready = false;

  const ms = (value) => (value?.toMillis ? value.toMillis() : Date.now());
  const postOf = (snap) => {
    const d = snap.data();
    return { ...d, id: snap.id, createdAt: ms(d.createdAt), updatedAt: ms(d.updatedAt) };
  };
  const guard = async (work) => {
    try { return await work(); } catch (error) {
      if (error instanceof BoardError) throw error;
      console.error(error);
      throw new BoardError(error?.code === 'permission-denied' ? 'denied' : 'network');
    }
  };
  const need = () => {
    if (!user) throw new BoardError('login');
    if (!user.nick) throw new BoardError('nick-needed');
    if (user.banned) throw new BoardError('banned');
    return user;
  };
  const needAdmin = () => { if (!user?.isAdmin) throw new BoardError('denied'); };

  async function profile(account) {
    if (!account) return null;
    const read = (name) => F.getDoc(F.doc(db, name, account.uid)).catch(() => null);
    const [mine, admin, ban] = await Promise.all([read('users'), read('admins'), read('banned')]);
    return { uid: account.uid, nick: mine?.exists() ? mine.data().nick : null, isAdmin: !!admin?.exists(), banned: !!ban?.exists() };
  }
  const announce = () => listeners.forEach((listener) => listener(user));
  A.onAuthStateChanged(auth, async (account) => { user = await profile(account); ready = true; announce(); });

  return {
    mode: 'firebase',
    onAuth(listener) { listeners.add(listener); if (ready) listener(user); },
    signIn: () => guard(async () => {
      try { await A.signInWithPopup(auth, new A.GoogleAuthProvider()); } catch (error) {
        if (/popup-closed|cancelled-popup/.test(error?.code || '')) return;
        throw new BoardError(/popup-blocked/.test(error?.code || '') ? 'popup' : 'network');
      }
    }),
    signOut: () => A.signOut(auth),
    setNick: (nick) => guard(async () => {
      if (!user) throw new BoardError('login');
      checkNick(nick, user.isAdmin);
      const key = nick.toLowerCase();
      if ((await F.getDoc(F.doc(db, 'nicks', key))).exists()) throw new BoardError('nick-taken');
      const batch = F.writeBatch(db);
      batch.set(F.doc(db, 'nicks', key), { uid: user.uid });
      batch.set(F.doc(db, 'users', user.uid), { nick, nickKey: key, createdAt: F.serverTimestamp() });
      await batch.commit();
      user = { ...user, nick };
      announce();
    }),
    listPosts: ({ cat, cursor, hidden = false } = {}) => guard(async () => {
      const parts = [F.where('hidden', '==', hidden)];
      if (cat) parts.push(F.where('cat', '==', cat));
      parts.push(F.orderBy('createdAt', 'desc'));
      if (cursor) parts.push(F.startAfter(cursor));
      const result = await F.getDocs(F.query(F.collection(db, 'posts'), ...parts, F.limit(LIMITS.page)));
      return { items: result.docs.map(postOf), cursor: result.docs.at(-1) || null, done: result.size < LIMITS.page };
    }),
    listPinned: () => guard(async () => {
      const result = await F.getDocs(F.query(F.collection(db, 'posts'), F.where('hidden', '==', false), F.where('pinned', '==', true), F.orderBy('createdAt', 'desc'), F.limit(5)));
      return result.docs.map(postOf);
    }),
    getPost: (id) => guard(async () => {
      // A hidden post is refused by the rules; to a visitor that is the same as not found.
      const snap = await F.getDoc(F.doc(db, 'posts', id)).catch((error) => { if (error?.code === 'permission-denied') return null; throw error; });
      if (!snap?.exists()) return null;
      const post = postOf(snap);
      const images = post.imageCount ? await F.getDocs(F.collection(db, 'posts', id, 'images')) : { docs: [] };
      post.images = images.docs.sort((a, b) => a.id.localeCompare(b.id)).map((doc) => doc.data().data);
      post.liked = user ? (await F.getDoc(F.doc(db, 'posts', id, 'likes', user.uid))).exists() : false;
      return post;
    }),
    createPost: ({ cat, title, body, images = [], thumb = '', pinned = false }) => guard(async () => {
      const me = need();
      const ref = F.doc(F.collection(db, 'posts'));
      const batch = F.writeBatch(db);
      batch.set(ref, {
        cat, title, body, uid: me.uid, nick: me.nick, staff: me.isAdmin, createdAt: F.serverTimestamp(), updatedAt: F.serverTimestamp(),
        likes: 0, comments: 0, hidden: false, pinned: me.isAdmin && pinned, imageCount: images.length, thumb
      });
      images.forEach((data, index) => batch.set(F.doc(db, 'posts', ref.id, 'images', String(index)), { data, uid: me.uid }));
      batch.set(F.doc(db, 'users', me.uid), { lastPostAt: F.serverTimestamp() }, { merge: true });
      await batch.commit();
      return ref.id;
    }),
    updatePost: (id, { cat, title, body, pinned }) => guard(async () => {
      const me = need();
      const change = { cat, title, body, updatedAt: F.serverTimestamp() };
      if (me.isAdmin && pinned !== undefined) change.pinned = pinned;
      await F.updateDoc(F.doc(db, 'posts', id), change);
    }),
    deletePost: (post) => guard(async () => {
      need();
      const batch = F.writeBatch(db);
      for (let index = 0; index < (post.imageCount || 0); index += 1) batch.delete(F.doc(db, 'posts', post.id, 'images', String(index)));
      batch.delete(F.doc(db, 'posts', post.id));
      await batch.commit();
    }),
    listComments: (id) => guard(async () => {
      const result = await F.getDocs(F.query(F.collection(db, 'posts', id, 'comments'), F.orderBy('createdAt', 'asc'), F.limit(300)));
      return result.docs.map((doc) => ({ ...doc.data(), id: doc.id, createdAt: ms(doc.data().createdAt) }));
    }),
    addComment: (id, body) => guard(async () => {
      const me = need();
      const ref = F.doc(F.collection(db, 'posts', id, 'comments'));
      const batch = F.writeBatch(db);
      batch.set(ref, { uid: me.uid, nick: me.nick, staff: me.isAdmin, body, createdAt: F.serverTimestamp(), deleted: false });
      batch.update(F.doc(db, 'posts', id), { comments: F.increment(1), lastCommentId: ref.id });
      batch.set(F.doc(db, 'users', me.uid), { lastCommentAt: F.serverTimestamp() }, { merge: true });
      await batch.commit();
    }),
    deleteComment: (id, commentId) => guard(async () => {
      need();
      await F.updateDoc(F.doc(db, 'posts', id, 'comments', commentId), { deleted: true, body: '' });
    }),
    toggleLike: (id) => guard(async () => {
      const me = need();
      const mark = F.doc(db, 'posts', id, 'likes', me.uid);
      const liked = (await F.getDoc(mark)).exists();
      const batch = F.writeBatch(db);
      if (liked) batch.delete(mark); else batch.set(mark, { at: F.serverTimestamp() });
      batch.update(F.doc(db, 'posts', id), { likes: F.increment(liked ? -1 : 1) });
      await batch.commit();
      return !liked;
    }),
    report: ({ post, comment, reason }) => guard(async () => {
      const me = need();
      await F.addDoc(F.collection(db, 'reports'), {
        postId: post.id, postTitle: post.title, commentId: comment?.id || null,
        targetUid: (comment || post).uid, targetNick: (comment || post).nick, excerpt: (comment?.body || post.body).slice(0, 200),
        reason, uid: me.uid, nick: me.nick, createdAt: F.serverTimestamp()
      });
    }),
    setHidden: (id, hidden) => guard(async () => { needAdmin(); await F.updateDoc(F.doc(db, 'posts', id), { hidden }); }),
    setPinned: (id, pinned) => guard(async () => { needAdmin(); await F.updateDoc(F.doc(db, 'posts', id), { pinned }); }),
    listReports: () => guard(async () => {
      needAdmin();
      const result = await F.getDocs(F.query(F.collection(db, 'reports'), F.orderBy('createdAt', 'desc'), F.limit(50)));
      return result.docs.map((doc) => ({ ...doc.data(), id: doc.id, createdAt: ms(doc.data().createdAt) }));
    }),
    closeReport: (id) => guard(async () => { needAdmin(); await F.deleteDoc(F.doc(db, 'reports', id)); }),
    ban: (uid, nick, reason) => guard(async () => { needAdmin(); await F.setDoc(F.doc(db, 'banned', uid), { nick, reason, at: F.serverTimestamp() }); }),
    unban: (uid) => guard(async () => { needAdmin(); await F.deleteDoc(F.doc(db, 'banned', uid)); }),
    listBanned: () => guard(async () => {
      needAdmin();
      const result = await F.getDocs(F.collection(db, 'banned'));
      return result.docs.map((doc) => ({ ...doc.data(), uid: doc.id, at: ms(doc.data().at) }));
    })
  };
}

/* ---------- Demo (localhost only) ---------- */
function demoStore() {
  const KEY = 'heroagency-board-demo-v1';
  const listeners = new Set();
  const hour = 3600000;
  const seed = () => {
    const now = Date.now();
    const post = (id, cat, title, body, nick, ago, extra = {}) => ({
      id, cat, title, body, uid: `demo-${nick}`, nick, staff: false, createdAt: now - ago * hour, updatedAt: now - ago * hour,
      likes: 0, comments: 0, hidden: false, pinned: false, imageCount: 0, thumb: '', images: [], ...extra
    });
    return {
      user: null,
      posts: [
        post('seed1', 'notice', '모험가 게시판 이용 안내', '모험가 여러분, 어서 오세요.\n\n이곳은 용사 사무소 이야기를 나누는 게시판입니다. 서로 존중하는 말로 이야기해 주세요.\n\n욕설, 도배, 광고, 타인의 개인정보가 담긴 글은 숨김 처리될 수 있습니다.', '사무소지기', 30, { staff: true, pinned: true, uid: 'demo-admin', likes: 12 }),
        post('seed2', 'guide', '초반 사냥터 추천 순서 정리', '처음 시작하면 숲 입구에서 장비를 맞추고 넘어가는 게 편했어요.\n\n다들 어떻게 진행하시나요?', '숲길용사', 5, { likes: 7, comments: 1 }),
        post('seed3', 'question', '결투장은 언제부터 열리나요?', '6 대 6 결투장 영상 보고 궁금해졌습니다.', '초보모험가', 9, { likes: 2 }),
        post('seed4', 'free', '영상 보고 왔습니다, 기대돼요', '사무소 다시 짓는 장면이 제일 좋았어요.', '망치든기사', 20, { likes: 5 }),
        post('seed5', 'bug', '건의: 게시판에 검색이 있으면 좋겠어요', '글이 많아지면 찾기 어려울 것 같아요.', '꼼꼼한서기', 26, { likes: 1 })
      ],
      comments: { seed2: [{ id: 'c1', uid: 'demo-초보모험가', nick: '초보모험가', staff: false, body: '정리 감사합니다!', createdAt: now - 4 * hour, deleted: false }] },
      likes: {}, reports: [], banned: [], lastPostAt: 0, lastCommentAt: 0
    };
  };
  let data;
  try { data = JSON.parse(localStorage.getItem(KEY)) || seed(); } catch { data = seed(); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { throw new BoardError('image-size'); } };
  const snapshot = () => (data.user ? { ...data.user } : null); // A fresh object, so the page can tell what changed.
  const announce = () => listeners.forEach((listener) => listener(snapshot()));
  const id = () => Math.random().toString(36).slice(2, 10);
  const copyOf = (value) => JSON.parse(JSON.stringify(value));
  const need = () => {
    if (!data.user) throw new BoardError('login');
    if (!data.user.nick) throw new BoardError('nick-needed');
    if (data.banned.some((entry) => entry.uid === data.user.uid)) throw new BoardError('banned');
    return data.user;
  };
  const needAdmin = () => { if (!data.user?.isAdmin) throw new BoardError('denied'); };
  const find = (postId) => data.posts.find((post) => post.id === postId);
  const canEdit = (item) => data.user && (data.user.isAdmin || item.uid === data.user.uid);
  const light = (post) => { const { images, ...rest } = post; return copyOf(rest); };

  return {
    mode: 'demo',
    onAuth(listener) { listeners.add(listener); listener(snapshot()); },
    async signIn() { data.user = { uid: 'demo-me', nick: null, isAdmin: false, banned: false }; save(); announce(); },
    async signOut() { data.user = null; save(); announce(); },
    async setDemoAdmin(on) { if (data.user) { data.user.isAdmin = on; save(); announce(); } },
    async reset() { data = seed(); save(); announce(); },
    async setNick(nick) {
      if (!data.user) throw new BoardError('login');
      checkNick(nick, data.user.isAdmin);
      if (data.posts.some((post) => post.nick.toLowerCase() === nick.toLowerCase() && post.uid !== data.user.uid)) throw new BoardError('nick-taken');
      data.user.nick = nick; save(); announce();
    },
    async listPosts({ cat, cursor = 0, hidden = false } = {}) {
      const all = data.posts.filter((post) => post.hidden === hidden && (!cat || post.cat === cat)).sort((a, b) => b.createdAt - a.createdAt);
      const items = all.slice(cursor, cursor + LIMITS.page).map(light);
      return { items, cursor: cursor + items.length, done: cursor + items.length >= all.length };
    },
    async listPinned() { return data.posts.filter((post) => post.pinned && !post.hidden).sort((a, b) => b.createdAt - a.createdAt).slice(0, 5).map(light); },
    async getPost(postId) {
      const post = find(postId);
      if (!post || (post.hidden && !canEdit(post))) return null;
      return { ...copyOf(post), liked: !!(data.user && data.likes[`${postId}/${data.user.uid}`]) };
    },
    async createPost({ cat, title, body, images = [], thumb = '', pinned = false }) {
      const me = need();
      if (cat === 'notice' && !me.isAdmin) throw new BoardError('denied');
      if (Date.now() - data.lastPostAt < 30000) throw new BoardError('denied');
      const now = Date.now();
      const post = { id: id(), cat, title, body, uid: me.uid, nick: me.nick, staff: me.isAdmin, createdAt: now, updatedAt: now, likes: 0, comments: 0, hidden: false, pinned: me.isAdmin && pinned, imageCount: images.length, thumb, images };
      data.posts.push(post); data.lastPostAt = now; save();
      return post.id;
    },
    async updatePost(postId, { cat, title, body, pinned }) {
      const me = need(); const post = find(postId);
      if (!post || !canEdit(post)) throw new BoardError('denied');
      Object.assign(post, { cat, title, body, updatedAt: Date.now() });
      if (me.isAdmin && pinned !== undefined) post.pinned = pinned;
      save();
    },
    async deletePost(post) {
      need();
      if (!canEdit(find(post.id) || {})) throw new BoardError('denied');
      data.posts = data.posts.filter((item) => item.id !== post.id); delete data.comments[post.id]; save();
    },
    async listComments(postId) { return copyOf(data.comments[postId] || []); },
    async addComment(postId, body) {
      const me = need();
      if (Date.now() - data.lastCommentAt < 5000) throw new BoardError('denied');
      (data.comments[postId] ||= []).push({ id: id(), uid: me.uid, nick: me.nick, staff: me.isAdmin, body, createdAt: Date.now(), deleted: false });
      find(postId).comments += 1; data.lastCommentAt = Date.now(); save();
    },
    async deleteComment(postId, commentId) {
      need();
      const comment = (data.comments[postId] || []).find((item) => item.id === commentId);
      if (!comment || !canEdit(comment)) throw new BoardError('denied');
      comment.deleted = true; comment.body = ''; save();
    },
    async toggleLike(postId) {
      const me = need(); const key = `${postId}/${me.uid}`; const post = find(postId);
      if (data.likes[key]) { delete data.likes[key]; post.likes -= 1; } else { data.likes[key] = true; post.likes += 1; }
      save();
      return !!data.likes[key];
    },
    async report({ post, comment, reason }) {
      const me = need();
      data.reports.unshift({ id: id(), postId: post.id, postTitle: post.title, commentId: comment?.id || null, targetUid: (comment || post).uid, targetNick: (comment || post).nick, excerpt: (comment?.body || post.body).slice(0, 200), reason, uid: me.uid, nick: me.nick, createdAt: Date.now() });
      save();
    },
    async setHidden(postId, hidden) { needAdmin(); find(postId).hidden = hidden; save(); },
    async setPinned(postId, pinned) { needAdmin(); find(postId).pinned = pinned; save(); },
    async listReports() { needAdmin(); return copyOf(data.reports); },
    async closeReport(reportId) { needAdmin(); data.reports = data.reports.filter((item) => item.id !== reportId); save(); },
    async ban(uid, nick, reason) { needAdmin(); data.banned = data.banned.filter((item) => item.uid !== uid).concat({ uid, nick, reason, at: Date.now() }); save(); },
    async unban(uid) { needAdmin(); data.banned = data.banned.filter((item) => item.uid !== uid); save(); },
    async listBanned() { needAdmin(); return copyOf(data.banned); }
  };
}
