/* 모험가 게시판 연결 설정 (Firebase 프로젝트: heroagency-community).
   이 값은 공개되어도 되는 값입니다. 실제 보호는 저장소 맨 위의 firestore.rules 가 맡습니다.
   firebase 를 null 로 바꾸면 게시판은 「준비 중」으로 보이고, 내 컴퓨터(localhost)에서는 미리보기용 예시 글이 보입니다. */
window.HeroBoardConfig = {
  firebase: {
    apiKey: 'AIzaSyAru5HA5H-vVEvcZe9NX9PNvBUfE-Nfcmo',
    authDomain: 'heroagency-community.firebaseapp.com',
    projectId: 'heroagency-community',
    appId: '1:876953615610:web:508578c097e24ab17edd43'
  }
};
