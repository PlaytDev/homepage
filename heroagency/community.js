(() => {
  const EMAIL = 'playt.dev@gmail.com';
  const MAILTO_LIMIT = 1900; // Windows mail apps drop longer mailto links.
  const storageKey = 'playtstudio-language';
  const copy = {
    ko: {
      forum: '모험가 게시판', forumIntro: '모험가들이 글과 그림을 올리고 이야기를 나누는 곳', forumGo: '게시판 가기 →',
      pageTitle: '용사 사무소 커뮤니티 · 플레이트스튜디오', description: '용사 사무소의 공지사항을 확인하고 문의를 남기는 게시판입니다.',
      skip: '본문 바로가기', home: '플레이트스튜디오 홈으로', languageLabel: '언어 선택', gameName: '용사 사무소', board: '사무소 게시판',
      notices: '공지사항', read: '쪽지 읽기', pinned: '중요', close: '닫기',
      contact: '문의 편지', contactIntro: '궁금한 점, 바라는 점을 적어 보내 주세요.', type: '어떤 이야기인가요?',
      types: ['게임 문의', '오류 제보', '의견 · 제안', '제휴 · 기타'],
      subject: '제목', message: '내용', send: '메일로 보내기', copyLetter: '내용 복사',
      note: '버튼을 누르면 메일 앱에 편지가 준비됩니다. 메일 앱에서 보내기를 눌러야 전달돼요.', to: '받는 곳',
      opened: '메일 앱에서 보내기를 눌러 주세요. 앱이 열리지 않으면 내용을 복사해 위 주소로 보내 주세요.',
      long: '내용이 길어 따로 복사해 두었어요. 열린 메일 본문에 붙여넣어 주세요.',
      copied: '편지를 복사했어요. 위 주소로 보내 주세요.', copyFailed: '복사하지 못했어요. 내용을 직접 선택해 복사해 주세요.',
      prefix: '[용사 사무소]', policy: '약관 및 정책',
      video: '플레이 영상', videoNote: '개발 중인 화면으로, 실제 출시 버전과 다를 수 있습니다.',
      captions: ['낡은 사무소를 물려받은 초보 용사', '몬스터를 사냥하며 성장하고', '지역을 지키는 보스에 도전!', '사무소를 방 하나씩 다시 일으키고', '6 대 6 결투장에서 실력을 겨뤄요', '모두가 함께 맞서는 월드 보스', '용사 사무소 · 개발 중']
    },
    en: {
      forum: 'Adventurer Board', forumIntro: 'Where adventurers post, share pictures and talk', forumGo: 'Open the board →',
      pageTitle: 'HeroAgency Community · PlaytStudio', description: 'Read HeroAgency notices and send us your questions.',
      skip: 'Skip to content', home: 'Back to PlaytStudio', languageLabel: 'Choose language', gameName: 'HeroAgency', board: 'Agency Board',
      notices: 'Notices', read: 'Read note', pinned: 'Important', close: 'Close',
      contact: 'Send a letter', contactIntro: 'Questions, ideas, wishes: write them down for us.', type: 'What is it about?',
      types: ['Game question', 'Bug report', 'Feedback', 'Business / other'],
      subject: 'Subject', message: 'Message', send: 'Send by email', copyLetter: 'Copy letter',
      note: 'This prepares your letter in your mail app. It is delivered once you press send there.', to: 'To',
      opened: 'Press send in your mail app. If it did not open, copy the letter and send it to the address above.',
      long: 'Your letter is long, so we copied it. Paste it into the email that just opened.',
      copied: 'Letter copied. Send it to the address above.', copyFailed: 'Could not copy. Please select the text and copy it yourself.',
      prefix: '[HeroAgency]', policy: 'Terms & policies',
      video: 'Gameplay video', videoNote: 'Footage from development. The released game may differ.',
      captions: ['Inherit a run-down office', 'Hunt monsters and grow stronger', 'Challenge the region boss!', 'Rebuild the office room by room', 'Test your team in 6 vs 6 duels', 'Face the world boss together', 'HeroAgency · In development']
    },
    ja: {
      forum: '冒険者掲示板', forumIntro: '冒険者が書き込みや画像を投稿して語り合う場所', forumGo: '掲示板へ →',
      pageTitle: 'HeroAgency コミュニティ · PlaytStudio', description: 'HeroAgencyのお知らせとお問い合わせの掲示板です。',
      skip: '本文へ移動', home: 'PlaytStudioホームへ', languageLabel: '言語を選択', gameName: 'HeroAgency', board: '事務所の掲示板',
      notices: 'お知らせ', read: 'メモを読む', pinned: '重要', close: '閉じる',
      contact: 'お問い合わせの手紙', contactIntro: 'ご質問やご要望をお書きください。', type: 'どんなお話ですか？',
      types: ['ゲームについて', '不具合の報告', 'ご意見・ご提案', '提携・その他'],
      subject: '件名', message: '内容', send: 'メールで送る', copyLetter: '内容をコピー',
      note: 'ボタンを押すとメールアプリに手紙が用意されます。アプリで送信すると届きます。', to: '宛先',
      opened: 'メールアプリで送信してください。開かない場合は内容をコピーし、上のアドレスへお送りください。',
      long: '内容が長いためコピーしました。開いたメールの本文に貼り付けてください。',
      copied: '手紙をコピーしました。上のアドレスへお送りください。', copyFailed: 'コピーできませんでした。内容を選択してコピーしてください。',
      prefix: '[HeroAgency]', policy: '規約・ポリシー',
      video: 'プレイ動画', videoNote: '開発中の映像です。実際の製品版とは異なる場合があります。',
      captions: ['古びた事務所を受け継いだ新米勇者', 'モンスターを狩って成長し', '地域を守るボスに挑戦！', '事務所を一部屋ずつ建て直し', '6対6の決闘場で腕試し', 'みんなで挑むワールドボス', 'HeroAgency · 開発中']
    },
    'zh-TW': {
      forum: '冒險者留言板', forumIntro: '冒險者發文、分享圖片、彼此交流的地方', forumGo: '前往留言板 →',
      pageTitle: 'HeroAgency 社群 · PlaytStudio', description: '查看HeroAgency公告並與我們聯絡的公告欄。',
      skip: '跳至主要內容', home: '返回PlaytStudio首頁', languageLabel: '選擇語言', gameName: 'HeroAgency', board: '事務所公告欄',
      notices: '公告', read: '閱讀紙條', pinned: '重要', close: '關閉',
      contact: '寫信給我們', contactIntro: '有疑問或建議，歡迎寫下來。', type: '想聊什麼呢？',
      types: ['遊戲問題', '錯誤回報', '意見與建議', '合作與其他'],
      subject: '標題', message: '內容', send: '用電子郵件寄出', copyLetter: '複製內容',
      note: '按下按鈕後，信件會在郵件App中準備好，在App中按下傳送才會寄出。', to: '收件地址',
      opened: '請在郵件App中按下傳送。若未開啟，請複製內容並寄到上方地址。',
      long: '內容較長，已為您複製。請貼到開啟的郵件內文中。',
      copied: '信件已複製，請寄到上方地址。', copyFailed: '無法複製，請自行選取內容複製。',
      prefix: '[HeroAgency]', policy: '條款與政策',
      video: '遊戲影片', videoNote: '畫面取自開發中版本，可能與正式版不同。',
      captions: ['繼承老舊事務所的新手勇者', '狩獵怪物，逐步成長', '挑戰鎮守地區的首領！', '一間一間重建事務所', '在6對6決鬥場一較高下', '眾人合力迎戰世界首領', 'HeroAgency · 開發中']
    }
  };
  const $ = (query) => document.querySelector(query);
  const selector = $('#language-select');
  const list = $('#notice-list');
  const dialog = $('#notice-dialog');
  const form = $('#letter-form');
  const status = $('#letter-status');
  const video = $('#gameplay');
  // Start of each scene in gameplay.mp4, then the end of the video.
  const sceneTimes = [0, 2.8, 7.5, 13.3, 19.9, 23.9, 30.6, 34.2];
  const captionTrack = video.addTextTrack('captions', 'PlaytStudio', 'ko');
  captionTrack.mode = 'showing';
  let locale = 'ko';
  const supported = (value) => Object.hasOwn(copy, value || '');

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

  const make = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  };
  const makeDate = (value) => {
    const time = make('time', 'note-date', value.replaceAll('-', '.'));
    time.dateTime = value;
    return time;
  };

  function openNotice(notice) {
    const text = notice[locale] || notice.ko;
    $('#dialog-title').textContent = text.title;
    $('#dialog-date').replaceChildren(makeDate(notice.date));
    $('#dialog-body').textContent = text.body;
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  function renderNotices() {
    const notices = [...window.HeroAgencyNotices].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned));
    list.replaceChildren(...notices.map((notice) => {
      const text = notice[locale] || notice.ko;
      const item = make('li', notice.pinned ? 'note-item is-pinned' : 'note-item');
      const button = make('button', 'note');
      button.type = 'button';
      button.setAttribute('aria-haspopup', 'dialog');
      const meta = make('span', 'note-meta');
      if (notice.pinned) meta.append(make('span', 'note-stamp', copy[locale].pinned));
      meta.append(makeDate(notice.date));
      button.append(meta, make('span', 'note-title', text.title));
      if (notice.pinned) button.append(make('span', 'note-excerpt', text.body.split('\n\n')[1] || text.body));
      button.append(make('span', 'note-read', copy[locale].read));
      button.addEventListener('click', () => openNotice(notice));
      item.append(button);
      return item;
    }));
  }

  function renderCaptions() {
    [...(captionTrack.cues || [])].forEach((cue) => captionTrack.removeCue(cue));
    copy[locale].captions.forEach((text, index) => {
      captionTrack.addCue(new VTTCue(sceneTimes[index], sceneTimes[index + 1], text));
    });
  }

  function applyLanguage(next, updateUrl = false) {
    locale = supported(next) ? next : 'ko';
    const words = copy[locale];
    document.documentElement.lang = locale;
    document.title = words.pageTitle;
    $('meta[name="description"]').content = words.description;
    selector.value = locale;
    document.querySelectorAll('[data-text]').forEach((element) => { element.textContent = words[element.dataset.text]; });
    document.querySelectorAll('[data-label]').forEach((element) => { element.setAttribute('aria-label', words[element.dataset.label]); });
    document.querySelectorAll('[data-home]').forEach((element) => { element.href = `../?lang=${locale}#heroagency`; });
    document.querySelectorAll('[data-forum]').forEach((element) => { element.href = `board/?lang=${locale}`; });
    words.types.forEach((label, index) => { form.elements.type.options[index].textContent = label; });
    status.textContent = '';
    if (dialog.open) dialog.close();
    renderNotices();
    renderCaptions();
    if (updateUrl) {
      try { localStorage.setItem(storageKey, locale); } catch { /* Optional preference. */ }
      const url = new URL(location.href);
      url.searchParams.set('lang', locale);
      history.replaceState(null, '', url);
    }
  }

  function letter() {
    const type = copy[locale].types[form.elements.type.selectedIndex];
    return { subject: `${copy[locale].prefix} ${type} · ${form.elements.subject.value.trim()}`, body: form.elements.message.value.trim() };
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const { subject, body } = letter();
    const base = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}`;
    const full = `${base}&body=${encodeURIComponent(body.replace(/\r?\n/g, '\r\n'))}`;
    if (full.length <= MAILTO_LIMIT) {
      status.textContent = copy[locale].opened;
      location.href = full;
      return;
    }
    try {
      await navigator.clipboard.writeText(body);
      status.textContent = copy[locale].long;
      location.href = base;
    } catch {
      status.textContent = copy[locale].copyFailed;
    }
  });

  $('#copy-letter').addEventListener('click', async () => {
    if (!form.reportValidity()) return;
    const { subject, body } = letter();
    try {
      await navigator.clipboard.writeText(`${subject}\n\n${body}`);
      status.textContent = copy[locale].copied;
    } catch {
      status.textContent = copy[locale].copyFailed;
    }
  });

  // Spaces alone would pass the built-in "required" check.
  form.addEventListener('focusout', (event) => {
    if (event.target.matches('input, textarea') && !event.target.value.trim()) event.target.value = '';
  });
  $('#dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  selector.addEventListener('change', () => applyLanguage(selector.value, true));
  applyLanguage(detectLanguage());
})();
