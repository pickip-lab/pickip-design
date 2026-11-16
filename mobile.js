const params = new URLSearchParams(window.location.search);
const previewMode = params.get('preview') === '1';
const screens = [
  ['splash', '첫 로딩'],
  ['login', '로그인'],
  ['welcome', '첫 가입 안내'],
  ['connections', '플랫폼 연결'],
  ['connection-detail', '연결 상세'],
  ['connection-error', '연결 오류'],
  ['rules', '수집 규칙'],
  ['rule-editor', '규칙 직접 추가'],
  ['inbox-empty', '빈 보관함'],
  ['inbox', '메시지 목록'],
  ['detail', '메시지 상세'],
  ['category-edit', '분류 수정'],
  ['profile', '내 정보']
];
const validScreens = new Set(screens.map(([key]) => key));
let screen = validScreens.has(params.get('screen')) ? params.get('screen') : 'splash';
let connections = { SLACK: 'NONE', DISCORD: 'NONE', MATTERMOST: 'NONE' };
let ruleSets = { SLACK: new Set(), DISCORD: new Set(), MATTERMOST: new Set() };
let customRules = { SLACK: [], DISCORD: [], MATTERMOST: [] };
let selectedConnection = 'SLACK';
let activeCategory = 'ALL';
let activeProvider = 'ALL';
let selectedId = 1;
let editingCategories = [];
let confirmDelete = false;
let deletedIds = new Set();
const device = document.getElementById('device');
const reviewNav = document.getElementById('review-nav');

const categoryNames = { DECISION: '결정', IDEA: '아이디어', ISSUE: '이슈', BOOKMARK: '북마크' };
const providers = {
  SLACK: { name: 'Slack', initial: 'S', description: '워크스페이스 메시지를 골라 담기' },
  DISCORD: { name: 'Discord', initial: 'D', description: '서버의 대화를 모아 보기' },
  MATTERMOST: { name: 'Mattermost', initial: 'M', description: '팀 대화를 놓치지 않기' }
};
const presets = [
  { category: 'DECISION', emoji: '✅', name: '결정', detail: '결정된 내용을 다시 찾을 때' },
  { category: 'IDEA', emoji: '💡', name: '아이디어', detail: '나중에 발전시킬 생각' },
  { category: 'ISSUE', emoji: '🐛', name: '이슈', detail: '확인이 필요한 문제' },
  { category: 'BOOKMARK', emoji: '📌', name: '북마크', detail: '두고두고 볼 메시지' }
];
const messages = [
  { id: 1, provider: 'SLACK', channel: 'product', workspace: 'PICKIP Team', author: '김지현', time: '15분 전', categories: ['DECISION'], title: '온보딩 흐름을 먼저 정리하기로 했어요', text: '다음 스프린트에서는 온보딩 흐름을 먼저 정리하겠습니다.\n카카오 로그인부터 플랫폼 연결까지 세 단계로 줄여봐요.', created: '2026. 11. 15. 오후 2:18', captured: '2026. 11. 15. 오후 2:20' },
  { id: 2, provider: 'DISCORD', channel: 'ideas', workspace: 'Design Lab', author: '서민서', time: '2시간 전', categories: ['IDEA', 'BOOKMARK'], title: '보관함에서 메시지를 다시 찾는 경험', text: '메시지에 반응한 순간의 맥락을 기억할 수 있게 출처와 작성자를 같이 보여주면 어떨까요?\n목록에서는 핵심 문장에 집중하고, 상세에서 원본으로 이어지게요.', created: '2026. 11. 15. 오후 12:12', captured: '2026. 11. 15. 오후 12:14' },
  { id: 3, provider: 'MATTERMOST', channel: 'backend', workspace: 'Engineering', author: '이도윤', time: '어제', categories: ['ISSUE'], title: '연결 오류가 발생한 동안의 이벤트 처리', text: '플랫폼 연결이 잠시 끊겨도 이벤트를 바로 버리지 말고 대기 상태로 보관해야 합니다.\n재연결 후 순서대로 다시 처리하면 수집 누락을 줄일 수 있어요.', created: '2026. 11. 14. 오전 11:06', captured: '2026. 11. 14. 오전 11:07' },
  { id: 4, provider: 'SLACK', channel: 'references', workspace: 'PICKIP Team', author: '박하늘', time: '11월 13일', categories: ['BOOKMARK'], title: '새로운 앱 아이콘 참고 자료', text: '아이콘은 작은 크기에서도 읽혀야 해서 색과 장식을 적게 쓰는 쪽이 좋겠습니다.\n앱과 웹에서 같은 형태를 유지해요.', created: '2026. 11. 13. 오후 5:32', captured: '2026. 11. 13. 오후 5:33' }
];

if (screen === 'category-edit') editingCategories = [...messages[0].categories];

if (previewMode && ['connection-detail', 'connection-error', 'rules', 'rule-editor', 'inbox-empty', 'inbox', 'detail', 'category-edit', 'profile'].includes(screen)) {
  connections.SLACK = screen === 'connection-error' ? 'ERROR' : 'CONNECTED';
  ruleSets.SLACK = new Set(['DECISION', 'IDEA']);
}

function brand() {
  return '<span class="brand"><img src="assets/pickip-icon-main.png" alt=""><span>PICKIP</span></span>';
}
function topbar(options = {}) {
  if (options.back) {
    return `<header class="topbar"><button type="button" class="back" data-go="${options.back}">뒤로</button><span class="top-title">${options.title || ''}</span><span class="top-spacer"></span></header>`;
  }
  return `<header class="topbar ${options.plain ? 'plain' : ''}">${brand()}${options.avatar === false ? '' : '<button type="button" class="avatar" data-go="profile" aria-label="내 정보">재현</button>'}</header>`;
}
function tabs(current) {
  return `<nav class="tabs" aria-label="앱 메뉴">
    <button type="button" data-go="inbox" class="${current === 'inbox' ? 'active' : ''}" ${current === 'inbox' ? 'aria-current="page"' : ''}><span class="glyph" aria-hidden="true">▣</span>보관함</button>
    <button type="button" data-go="connections" class="${current === 'connections' ? 'active' : ''}" ${current === 'connections' ? 'aria-current="page"' : ''}><span class="glyph" aria-hidden="true">⌁</span>플랫폼</button>
    <button type="button" data-go="rules" class="${current === 'rules' ? 'active' : ''}" ${current === 'rules' ? 'aria-current="page"' : ''}><span class="glyph" aria-hidden="true">☷</span>규칙</button>
  </nav>`;
}
function tags(categories) {
  return categories.map(category => `<span class="tag">${categoryNames[category]}</span>`).join('');
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}
function splashScreen() {
  return `<section class="screen splash" aria-label="첫 로딩 화면">
    <div class="splash-center"><img src="assets/pickip-icon-main.png" alt="PICKIP 로고"><strong>PICKIP</strong><span>Pick it, Keep it.</span></div>
    <div class="splash-bottom" role="progressbar" aria-label="앱 시작 중"><span></span></div>
  </section>`;
}
function loginScreen() {
  return `<section class="screen auth" aria-label="로그인 화면">
    ${topbar({ plain: true, avatar: false })}
    <div class="auth-content">
      <div class="auth-copy"><p class="eyebrow">PICK IT, KEEP IT.</p><h1>흩어진 메시지,<br>한곳에.</h1><p>메신저에서 이모지로 골라 담고<br>필요할 때 바로 꺼내보세요.</p></div>
      <div class="auth-art" aria-hidden="true"><div class="art-halo"></div><div class="art-card back-card"></div><div class="art-card front-card"><small># product</small><div class="art-line"></div><div class="art-line short"></div><span class="art-tag">결정 · 저장됨</span></div></div>
      <div class="auth-action"><button class="kakao-button" type="button" data-action="login" aria-label="카카오 로그인"><img src="assets/kakao-login.svg" alt="카카오 로그인"></button><p class="auth-note">처음 이용하면 카카오 로그인 후 계정이 자동으로 만들어집니다.</p></div>
    </div>
  </section>`;
}
function welcomeScreen() {
  return `<section class="screen welcome" aria-label="첫 가입 안내 화면">
    ${topbar({ plain: true })}
    <div class="scroll"><div class="welcome-hero"><img class="welcome-logo" src="assets/pickip-icon-main.png" alt=""><p class="eyebrow">WELCOME TO PICKIP</p><h1>재현님,<br>계정이 준비됐어요.</h1><p>이제 메시지를 골라 담을 준비를 해볼까요?<br>세 단계면 시작할 수 있어요.</p></div>
      <div class="steps"><div class="step"><span class="step-num">01</span><span><strong>플랫폼 연결</strong><small>대화가 있는 곳을 연결해요</small></span></div><div class="step"><span class="step-num">02</span><span><strong>수집 규칙 만들기</strong><small>이모지와 분류를 정해요</small></span></div><div class="step"><span class="step-num">03</span><span><strong>메시지 골라 담기</strong><small>메신저에서 이모지를 눌러요</small></span></div></div>
    </div>
    <div class="bottom-action"><button type="button" class="primary" data-go="connections">플랫폼 연결하기</button></div>
  </section>`;
}
function connectionScreen() {
  const cards = Object.entries(providers).map(([key, provider]) => {
    const status = connections[key];
    const statusText = { NONE: provider.description, CONNECTED: '<span class="status-dot"></span>연결됨 · 예시 공간', ERROR: '연결 확인 필요 · 예시 공간', DISCONNECTED: '연결 해제됨 · 예시 공간' }[status];
    const actionText = status === 'NONE' ? `${provider.name} 연결하기` : status === 'ERROR' ? '연결 문제 보기' : '연결 상세 보기';
    return `<article class="platform-card"><div class="platform-row"><span class="platform-icon" aria-hidden="true">${provider.initial}</span><span><strong>${provider.name}</strong><small>${statusText}</small></span></div>
      <button type="button" class="platform-action ${status === 'CONNECTED' ? 'connected' : ''}" data-action="${status === 'NONE' ? 'connect' : 'open-connection'}" data-provider="${key}">${actionText}</button></article>`;
  }).join('');
  const anyConnected = Object.values(connections).some(status => status !== 'NONE');
  return `<section class="screen" aria-label="플랫폼 연결 화면">
    ${topbar()}
    <div class="scroll"><div class="page"><div class="section-head"><p class="eyebrow">CONNECT</p><h1>플랫폼 연결</h1><p class="intro">중요한 대화가 있는 곳을 연결해 주세요.<br>연결한 계정의 메시지만 골라 담을 수 있어요.</p></div>
      <div class="platform-list">${cards}</div><div class="info-card"><strong>메시지는 언제 저장되나요?</strong>연결 후 정한 이모지를 직접 누른 메시지만 보관함에 들어옵니다.</div>
    </div></div>
    ${anyConnected ? '<div class="bottom-action"><button type="button" class="primary" data-go="rules">수집 규칙 설정하기</button></div>' : tabs('connections')}
  </section>`;
}
function connectionDetailScreen() {
  const provider = providers[selectedConnection];
  const status = screen === 'connection-error' ? 'ERROR' : connections[selectedConnection];
  if (status === 'NONE') return connectionScreen();
  const stateLabel = { CONNECTED: '정상 연결', ERROR: '재연결 필요', DISCONNECTED: '연결 해제됨' }[status];
  const stateText = status === 'CONNECTED' ? '새로 누르는 이모지의 메시지를 수집할 준비가 됐어요.' : status === 'ERROR' ? '인증 정보에 문제가 생겨 새 메시지 수집이 잠시 멈췄어요. 다시 연결하면 대기 중인 이벤트를 처리할 수 있어요.' : '새 메시지는 수집하지 않습니다. 이미 저장한 메시지는 보관함에 남아 있어요.';
  const primaryAction = status === 'CONNECTED'
    ? '<button type="button" class="primary" data-go="rules">이 연결의 수집 규칙 보기</button>'
    : `<button type="button" class="primary" data-action="reconnect" data-provider="${selectedConnection}">다시 연결하기</button>`;
  return `<section class="screen" aria-label="플랫폼 연결 상세 화면">${topbar({ back: 'connections', title: '연결 상세' })}<div class="scroll"><div class="page"><div class="connection-hero"><span class="platform-icon large">${provider.initial}</span><p class="eyebrow">${provider.name.toUpperCase()}</p><h1>${provider.name}</h1><p class="intro">예시 공간 · 내 계정</p></div><div class="state-panel ${status === 'ERROR' ? 'error' : ''}"><strong><span class="status-dot"></span>${stateLabel}</strong><p>${stateText}</p></div><div class="detail-section connection-facts"><div class="detail-label">연결 정보</div><dl class="facts"><dt>플랫폼</dt><dd>${provider.name}</dd><dt>공간</dt><dd>예시 공간</dd><dt>연결 시각</dt><dd>2026. 11. 15. 오후 2:05</dd></dl></div>${status === 'CONNECTED' ? '<p class="subtle-note">연결을 해제해도 이미 저장된 메시지와 수집 규칙은 유지됩니다.</p><button type="button" class="text-button disconnect" data-action="disconnect">연결 해제</button>' : ''}</div></div><div class="bottom-action">${primaryAction}</div></section>`;
}
function rulesScreen() {
  const connected = Object.keys(connections).filter(key => connections[key] !== 'NONE');
  if (!connected.length) {
    return `<section class="screen" aria-label="수집 규칙 화면">${topbar()}<div class="scroll"><div class="page"><div class="section-head"><p class="eyebrow">REACTION RULES</p><h1>수집 규칙</h1></div><div class="empty-state"><div class="empty-symbol"><img src="assets/pickip-icon-main.png" alt=""></div><h2>먼저 플랫폼을 연결해 주세요</h2><p>연결된 플랫폼별로 이모지와<br>분류를 정할 수 있어요.</p><button type="button" data-go="connections">플랫폼 연결하기</button></div></div></div>${tabs('rules')}</section>`;
  }
  if (connections[selectedConnection] === 'NONE') selectedConnection = connected[0];
  const currentRules = ruleSets[selectedConnection];
  const cards = presets.map(preset => `<div class="rule-card"><span class="rule-emoji" aria-hidden="true">${preset.emoji}</span><span><strong>${preset.name}</strong><small>${preset.detail}</small></span><button type="button" data-action="toggle-rule" data-category="${preset.category}" class="${currentRules.has(preset.category) ? 'added' : ''}" aria-pressed="${currentRules.has(preset.category)}">${currentRules.has(preset.category) ? '등록됨' : '추가'}</button></div>`).join('');
  const customCards = customRules[selectedConnection].map((rule, index) => `<div class="rule-card"><span class="rule-emoji custom" aria-hidden="true">✳</span><span><strong>${escapeHtml(rule.emoji)}</strong><small>분류: ${categoryNames[rule.category]}</small></span><button type="button" data-action="delete-custom-rule" data-index="${index}">삭제</button></div>`).join('');
  const connectionOptions = connected.map(key => `<option value="${key}" ${selectedConnection === key ? 'selected' : ''}>${providers[key].name} · 예시 공간</option>`).join('');
  return `<section class="screen" aria-label="수집 규칙 화면">${topbar()}<div class="scroll"><div class="page"><div class="section-head"><p class="eyebrow">REACTION RULES</p><h1>수집 규칙</h1><p class="intro">정한 이모지를 메시지에 누르면<br>해당 분류로 저장해요.</p></div><div class="connection-picker"><span><small>적용할 연결</small><select id="rule-connection" aria-label="규칙을 적용할 연결">${connectionOptions}</select></span></div><h2 class="subhead">추천 규칙</h2><div class="rule-list">${cards}</div><button type="button" class="add-custom" data-go="rule-editor">＋ 이모지 직접 추가</button>${customCards ? `<h2 class="subhead custom-heading">직접 추가한 규칙</h2><div class="rule-list">${customCards}</div>` : ''}<p class="subtle-note">규칙은 새로 누르는 이모지부터 적용됩니다. 이전에 저장한 메시지는 그대로 유지돼요.</p></div></div><div class="bottom-action"><button type="button" class="primary" data-go="inbox-empty" ${currentRules.size || customRules[selectedConnection].length ? '' : 'disabled'}>보관함으로 가기</button></div></section>`;
}
function ruleEditorScreen() {
  const discord = selectedConnection === 'DISCORD';
  const help = discord ? 'Discord 유니코드 이모지 또는 custom:이모지ID를 입력해 주세요.' : `${providers[selectedConnection].name}에서 사용하는 이모지 이름을 콜론 없이 입력해 주세요.`;
  const placeholder = discord ? '✅ 또는 custom:123456789' : 'white_check_mark';
  return `<section class="screen" aria-label="수집 규칙 직접 추가 화면">${topbar({ back: 'rules', title: '규칙 추가' })}<div class="scroll"><div class="page"><div class="section-head"><p class="eyebrow">NEW RULE</p><h1>이모지 규칙 추가</h1><p class="intro">${providers[selectedConnection].name}에서 누를 이모지와<br>저장할 분류를 연결해 주세요.</p></div><label class="form-label" for="custom-emoji">이모지</label><input class="form-input" id="custom-emoji" type="text" maxlength="120" placeholder="${placeholder}" autocomplete="off"><p class="form-help">${help}</p><label class="form-label category-label" for="custom-category">저장할 분류</label><select class="form-input" id="custom-category">${Object.entries(categoryNames).map(([key,label]) => `<option value="${key}">${label}</option>`).join('')}</select></div></div><div class="bottom-action"><button type="button" class="primary" data-action="save-custom-rule">규칙 저장하기</button></div></section>`;
}
function visibleMessages() {
  return messages.filter(message => !deletedIds.has(message.id) &&
    (activeCategory === 'ALL' || message.categories.includes(activeCategory)) &&
    (activeProvider === 'ALL' || message.provider === activeProvider));
}
function inboxScreen(empty = false) {
  const chips = [['ALL','전체'], ...Object.entries(categoryNames)].map(([key, label]) => `<button type="button" class="filter-chip ${activeCategory === key ? 'active' : ''}" data-action="filter-category" data-category="${key}" aria-pressed="${activeCategory === key}">${label}</button>`).join('');
  const list = visibleMessages().map(message => `<button type="button" class="message-row" data-action="open-message" data-id="${message.id}" aria-label="${message.provider}, ${message.title}"><span class="source-initial" aria-hidden="true">${providers[message.provider].initial}</span><span class="message-info"><span class="message-meta"><strong>${message.provider}</strong><span>· #${message.channel}</span><time>${message.time}</time></span><span class="message-body">${message.text.replaceAll('\n', ' ')}</span><span>${tags(message.categories)}</span></span></button>`).join('');
  const emptyContent = empty ? `<div class="empty-state"><div class="empty-symbol"><img src="assets/pickip-icon-main.png" alt=""></div><h2>아직 담긴 메시지가 없어요</h2><p>메신저에서 정해 둔 이모지를 누르면<br>중요한 메시지가 이곳에 쌓입니다.</p><button type="button" data-go="rules">수집 규칙 확인하기</button><button type="button" class="text-button" data-go="inbox">시안에서 예시 메시지 보기</button></div>` : list || '<div class="empty-state"><h2>이 조건에 맞는 메시지가 없어요</h2><p>다른 분류나 플랫폼을 선택해 보세요.</p></div>';
  return `<section class="screen" aria-label="메시지 보관함 화면">${topbar()}<div class="scroll"><div class="inbox-top"><div class="inbox-heading"><p class="eyebrow">YOUR SPACE</p><h1>내 보관함</h1><p>골라 둔 메시지를 한곳에서 다시 꺼내보세요.</p></div><div class="filters" role="group" aria-label="카테고리 필터">${chips}</div><select class="provider-filter" id="message-provider" aria-label="플랫폼 필터"><option value="ALL" ${activeProvider === 'ALL' ? 'selected' : ''}>모든 플랫폼 ▾</option><option value="SLACK" ${activeProvider === 'SLACK' ? 'selected' : ''}>Slack</option><option value="DISCORD" ${activeProvider === 'DISCORD' ? 'selected' : ''}>Discord</option><option value="MATTERMOST" ${activeProvider === 'MATTERMOST' ? 'selected' : ''}>Mattermost</option></select></div><div class="message-list">${emptyContent}</div></div>${tabs('inbox')}</section>`;
}
function selectedMessage() {
  return messages.find(message => message.id === selectedId && !deletedIds.has(message.id)) || messages.find(message => !deletedIds.has(message.id));
}
function detailScreen() {
  const message = selectedMessage();
  if (!message) return inboxScreen(true);
  const facts = [['플랫폼', message.provider], ['공간', message.workspace], ['채널', `#${message.channel}`], ['작성자', message.author], ['작성 시각', message.created], ['수집 시각', message.captured]].map(([key, value]) => `<dt>${key}</dt><dd>${value}</dd>`).join('');
  const modal = confirmDelete ? `<div class="confirm-backdrop"><div class="confirm" role="dialog" aria-modal="true" aria-labelledby="delete-title"><h2 id="delete-title">이 메시지를 삭제할까요?</h2><p>PICKIP 보관함에서 삭제됩니다. 원본 플랫폼의 메시지는 유지돼요.</p><div class="confirm-buttons"><button type="button" data-action="cancel-delete">취소</button><button type="button" class="danger" data-action="confirm-delete">삭제</button></div></div></div>` : '';
  return `<section class="screen detail-screen" aria-label="메시지 상세 화면">${topbar({ back: 'inbox', title: '메시지 상세' })}<div class="scroll"><div class="detail-content"><span class="detail-kicker">PICKED MESSAGE</span><h1>${message.title}</h1><p class="detail-text">${message.text}</p><div class="divider"></div><section class="detail-section"><div class="detail-section-header"><div class="detail-label">분류</div><button type="button" data-go="category-edit">수정</button></div><div>${tags(message.categories)}</div></section><section class="detail-section"><div class="detail-label">출처와 기록</div><dl class="facts">${facts}</dl></section></div></div><div class="detail-actions"><button type="button" class="primary" disabled>원본에서 보기 ↗</button><button type="button" class="delete-link" data-action="ask-delete">삭제</button></div>${modal}</section>`;
}
function categoryEditScreen() {
  const message = selectedMessage();
  if (!message) return inboxScreen(true);
  const rows = Object.entries(categoryNames).map(([key, label]) => `<label class="category-check"><input type="checkbox" data-category-choice="${key}" ${editingCategories.includes(key) ? 'checked' : ''}><span>${label}</span></label>`).join('');
  return `<section class="screen" aria-label="메시지 분류 수정 화면">${topbar({ back: 'detail', title: '분류 수정' })}<div class="scroll"><div class="page"><div class="section-head"><p class="eyebrow">ORGANIZE</p><h1>분류 바꾸기</h1><p class="intro">필요한 분류를 여러 개 선택할 수 있어요.<br>선택을 모두 해제해도 메시지는 보관함에 남습니다.</p></div><div class="category-checks">${rows}</div></div></div><div class="bottom-action"><button type="button" class="primary" data-action="save-categories">저장하기</button></div></section>`;
}
function profileScreen() {
  return `<section class="screen" aria-label="내 정보 화면">${topbar({ back: 'inbox', title: '내 정보' })}<div class="scroll"><div class="page"><div class="section-head"><p class="eyebrow">MY ACCOUNT</p><h1>내 정보</h1></div><div class="profile-card"><span class="avatar">재현</span><span><strong>재현님</strong><small>카카오 계정으로 로그인</small></span></div><div class="menu-card"><button type="button" data-go="connections">연결한 플랫폼 <span>›</span></button><button type="button" data-go="rules">수집 규칙 <span>›</span></button><button type="button" data-action="logout">로그아웃 <span>›</span></button></div><p class="subtle-note">계정 이름과 사진은 카카오 프로필에서 가져옵니다.</p></div></div>${tabs('inbox')}</section>`;
}
function render() {
  const view = {
    splash: splashScreen, login: loginScreen, welcome: welcomeScreen,
    connections: connectionScreen, 'connection-detail': connectionDetailScreen,
    'connection-error': connectionDetailScreen, rules: rulesScreen,
    'rule-editor': ruleEditorScreen,
    'inbox-empty': () => inboxScreen(true), inbox: () => inboxScreen(false),
    detail: detailScreen, 'category-edit': categoryEditScreen, profile: profileScreen
  };
  device.innerHTML = view[screen]();
  reviewNav.innerHTML = screens.map(([key, label], index) => `<button type="button" data-review="${key}" class="${screen === key ? 'active' : ''}">${String(index + 1).padStart(2, '0')} ${label}</button>`).join('');
  document.title = `PICKIP — ${screens.find(([key]) => key === screen)[1]}`;
}
function go(next) {
  if (!validScreens.has(next)) return;
  if (next === 'category-edit') editingCategories = [...selectedMessage().categories];
  if (next !== 'detail') confirmDelete = false;
  screen = next;
  const url = new URL(window.location.href);
  url.searchParams.set('screen', next);
  window.history.replaceState(null, '', url);
  render();
}
function showToast(message) {
  device.querySelector('.toast')?.remove();
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  device.append(toast);
  window.setTimeout(() => toast.remove(), 3200);
}
document.addEventListener('click', event => {
  const target = event.target.closest('button');
  if (!target) return;
  if (target.dataset.review) {
    const next = target.dataset.review;
    if (['connection-detail', 'connection-error', 'rules', 'rule-editor', 'inbox-empty', 'inbox', 'detail', 'category-edit', 'profile'].includes(next)) {
      connections.SLACK = next === 'connection-error' ? 'ERROR' : 'CONNECTED';
      selectedConnection = 'SLACK';
    }
    if (next === 'category-edit') editingCategories = [...selectedMessage().categories];
    go(next);
    return;
  }
  if (target.dataset.go) { go(target.dataset.go); return; }
  const action = target.dataset.action;
  if (action === 'login') go('welcome');
  if (action === 'connect') {
    const key = target.dataset.provider;
    if (connections[key] === 'NONE') {
      connections[key] = 'CONNECTED';
      selectedConnection = key;
      render();
      showToast('시안에서 연결된 상태로 전환했습니다.');
    }
  }
  if (action === 'open-connection') {
    selectedConnection = target.dataset.provider;
    go(connections[selectedConnection] === 'ERROR' ? 'connection-error' : 'connection-detail');
  }
  if (action === 'reconnect') {
    connections[selectedConnection] = 'CONNECTED';
    go('connection-detail');
    showToast('시안에서 다시 연결된 상태로 전환했습니다.');
  }
  if (action === 'disconnect') {
    connections[selectedConnection] = 'DISCONNECTED';
    go('connections');
    showToast('연결을 해제했습니다. 저장된 메시지는 유지됩니다.');
  }
  if (action === 'toggle-rule') {
    const key = target.dataset.category;
    const currentRules = ruleSets[selectedConnection];
    if (currentRules.has(key)) currentRules.delete(key); else currentRules.add(key);
    render();
  }
  if (action === 'save-custom-rule') {
    const emoji = document.getElementById('custom-emoji').value.trim();
    const category = document.getElementById('custom-category').value;
    if (!emoji) { showToast('이모지 값을 입력해 주세요.'); return; }
    if (customRules[selectedConnection].some(rule => rule.emoji === emoji)) { showToast('이미 추가한 이모지입니다.'); return; }
    customRules[selectedConnection].push({ emoji, category });
    go('rules');
    showToast('직접 입력한 규칙을 추가했습니다.');
  }
  if (action === 'delete-custom-rule') {
    customRules[selectedConnection].splice(Number(target.dataset.index), 1);
    render();
  }
  if (action === 'filter-category') {
    activeCategory = target.dataset.category;
    render();
  }
  if (action === 'open-message') {
    selectedId = Number(target.dataset.id);
    go('detail');
  }
  if (action === 'save-categories') {
    selectedMessage().categories = [...editingCategories];
    go('detail');
    showToast('분류를 변경했습니다.');
  }
  if (action === 'ask-delete') { confirmDelete = true; render(); }
  if (action === 'cancel-delete') { confirmDelete = false; render(); }
  if (action === 'confirm-delete') {
    deletedIds.add(selectedId);
    confirmDelete = false;
    go('inbox');
    showToast('시안에서 메시지를 삭제했습니다.');
  }
  if (action === 'logout') {
    connections = { SLACK: 'NONE', DISCORD: 'NONE', MATTERMOST: 'NONE' };
    ruleSets = { SLACK: new Set(), DISCORD: new Set(), MATTERMOST: new Set() };
    customRules = { SLACK: [], DISCORD: [], MATTERMOST: [] };
    go('login');
  }
});
document.addEventListener('change', event => {
  if (event.target.id === 'rule-connection') {
    selectedConnection = event.target.value;
    render();
  }
  if (event.target.id === 'message-provider') {
    activeProvider = event.target.value;
    render();
  }
  if (event.target.dataset.categoryChoice) {
    const key = event.target.dataset.categoryChoice;
    if (event.target.checked && !editingCategories.includes(key)) editingCategories.push(key);
    if (!event.target.checked) editingCategories = editingCategories.filter(item => item !== key);
  }
});
render();
if (screen === 'splash' && !previewMode) {
  window.setTimeout(() => { if (screen === 'splash') go('login'); }, 1700);
}
