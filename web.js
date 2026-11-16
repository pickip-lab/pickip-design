const query = new URLSearchParams(window.location.search);
const previewOnly = query.get('preview') === '1';
const screens = [
  ['login', '로그인'], ['auth-loading', '로그인 확인'], ['welcome', '첫 가입 안내'],
  ['connections', '플랫폼 연결'], ['connection-detail', '연결 상세'], ['connection-error', '연결 오류'],
  ['rules', '수집 규칙'], ['rule-editor', '규칙 직접 추가'],
  ['inbox-empty', '빈 보관함'], ['inbox', '메시지 보관함'],
  ['detail', '메시지 상세'], ['category-edit', '분류 수정'], ['profile', '내 정보']
];
const validScreens = new Set(screens.map(([key]) => key));
// Keep this breakpoint aligned with the single-column inbox in web.css.
const singlePane = window.matchMedia('(max-width: 1024px)');
let screen = validScreens.has(query.get('screen')) ? query.get('screen') : 'login';
let connections = { SLACK: 'NONE', DISCORD: 'NONE', MATTERMOST: 'NONE' };
let selectedConnection = 'SLACK';
let ruleSets = { SLACK: new Set(), DISCORD: new Set(), MATTERMOST: new Set() };
let customRules = { SLACK: [], DISCORD: [], MATTERMOST: [] };
let categoryFilter = 'ALL';
let providerFilter = 'ALL';
let selectedId = 1;
let editingCategories = [];
let deletedIds = new Set();
let confirmDelete = false;
const root = document.getElementById('web-root');
const switcher = document.getElementById('preview-switcher');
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
  { id: 1, provider: 'SLACK', workspace: 'PICKIP Team', channel: 'product', author: '김지현', time: '15분 전', categories: ['DECISION'], title: '온보딩 흐름을 먼저 정리하기로 했어요', text: '다음 스프린트에서는 온보딩 흐름을 먼저 정리하겠습니다.\n카카오 로그인부터 플랫폼 연결까지 세 단계로 줄여봐요.', created: '2026. 11. 15. 오후 2:18', captured: '2026. 11. 15. 오후 2:20' },
  { id: 2, provider: 'DISCORD', workspace: 'Design Lab', channel: 'ideas', author: '서민서', time: '2시간 전', categories: ['IDEA','BOOKMARK'], title: '보관함에서 메시지를 다시 찾는 경험', text: '메시지에 반응한 순간의 맥락을 기억할 수 있게 출처와 작성자를 같이 보여주면 어떨까요?\n목록에서는 핵심 문장에 집중하고, 상세에서 원본으로 이어지게요.', created: '2026. 11. 15. 오후 12:12', captured: '2026. 11. 15. 오후 12:14' },
  { id: 3, provider: 'MATTERMOST', workspace: 'Engineering', channel: 'backend', author: '이도윤', time: '어제', categories: ['ISSUE'], title: '연결 오류가 발생한 동안의 이벤트 처리', text: '플랫폼 연결이 잠시 끊겨도 이벤트를 바로 버리지 말고 대기 상태로 보관해야 합니다.\n재연결 후 순서대로 다시 처리하면 수집 누락을 줄일 수 있어요.', created: '2026. 11. 14. 오전 11:06', captured: '2026. 11. 14. 오전 11:07' },
  { id: 4, provider: 'SLACK', workspace: 'PICKIP Team', channel: 'references', author: '박하늘', time: '11월 13일', categories: ['BOOKMARK'], title: '새로운 앱 아이콘 참고 자료', text: '아이콘은 작은 크기에서도 읽혀야 해서 색과 장식을 적게 쓰는 쪽이 좋겠습니다.\n앱과 웹에서 같은 형태를 유지해요.', created: '2026. 11. 13. 오후 5:32', captured: '2026. 11. 13. 오후 5:33' }
];
if (screen === 'category-edit') editingCategories = [...messages[0].categories];
if (previewOnly && !['login','auth-loading','welcome','connections'].includes(screen)) {
  connections.SLACK = screen === 'connection-error' ? 'ERROR' : 'CONNECTED';
  ruleSets.SLACK = new Set(['DECISION','IDEA']);
}
if (previewOnly) document.body.classList.add('preview-only');

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}
function logo() {
  return '<span class="brand"><img src="assets/pickip-icon-main.png" alt=""><span>PICKIP</span></span>';
}
function tags(categories) {
  return categories.map(category => `<span class="tag">${categoryNames[category]}</span>`).join('');
}
function pageHead(kicker, title, subtitle, action = '') {
  return `<div class="page-head"><div class="copy"><p class="eyebrow">${kicker}</p><h1 class="title">${title}</h1><p class="subtitle">${subtitle}</p></div>${action}</div>`;
}
function shell(content, active = '') {
  const items = [['inbox','▣','보관함'],['connections','⌁','플랫폼 연결'],['rules','☷','수집 규칙']];
  const nav = items.map(([key,icon,label]) => `<button type="button" data-go="${key}" aria-label="${label}" title="${label}" class="${active === key ? 'active' : ''}" ${active === key ? 'aria-current="page"' : ''}><span class="icon" aria-hidden="true">${icon}</span><span class="label">${label}</span></button>`).join('');
  return `<div class="shell"><aside class="sidebar">${logo()}<p class="side-kicker">WORKSPACE</p><nav class="side-nav" aria-label="주 메뉴">${nav}</nav><div class="side-spacer"></div><p class="side-quote">Pick it, Keep it.<br>중요한 대화를 다시 찾기 쉽게.</p><button type="button" class="profile-trigger" data-go="profile" aria-label="내 정보"><span class="avatar">재현</span><span><strong>재현님</strong><small>내 보관함</small></span></button></aside><div><header class="mobile-header">${logo()}<button type="button" data-go="profile">내 정보</button></header><main class="main"><div class="content">${content}</div></main><nav class="bottom-nav" aria-label="주 메뉴">${nav}</nav></div></div>`;
}
function loginView() {
  return `<main class="auth-layout"><section class="auth-brand-panel">${logo()}<div class="auth-orbit"></div><div class="auth-preview-card" aria-hidden="true"><strong># product</strong><div class="line"></div><div class="line short"></div><span class="tag">결정 · 저장됨</span></div><h1>흩어진 메시지,<br><em>한곳에.</em></h1><p>메신저에서 이모지로 골라 담고<br>필요할 때 바로 꺼내보세요.</p></section><section class="auth-form-panel"><div class="auth-form"><img class="mini-logo" src="assets/pickip-icon-main.png" alt="PICKIP"><p class="eyebrow">WELCOME TO PICKIP</p><h2>중요한 대화를<br>다시 찾기 쉽게.</h2><p>카카오 계정으로 간편하게 시작해 보세요.</p><div class="auth-divider"></div><button type="button" class="kakao-button" data-action="login" aria-label="카카오 로그인"><img src="assets/kakao-login.svg" alt="카카오 로그인"></button><p class="auth-note">처음 이용하면 카카오 로그인 후 계정이 자동으로 만들어집니다.</p></div></section></main>`;
}
function authLoadingView() {
  return `<main class="welcome-layout"><header class="welcome-head">${logo()}</header><div class="welcome-center" style="text-align:center;max-width:500px"><img class="logo-large" src="assets/pickip-icon-main.png" alt=""><p class="eyebrow">ONE MOMENT</p><h1>로그인을 확인하고 있어요</h1><p>잠시만 기다려 주세요.</p></div></main>`;
}
function welcomeView() {
  return `<main class="welcome-layout"><header class="welcome-head">${logo()}</header><div class="welcome-center"><img class="logo-large" src="assets/pickip-icon-main.png" alt=""><p class="eyebrow">WELCOME TO PICKIP</p><h1>재현님, 계정이 준비됐어요.</h1><p>이제 메시지를 골라 담을 준비를 해볼까요? 세 단계면 시작할 수 있어요.</p><div class="welcome-steps"><div class="welcome-step"><small>01</small><strong>플랫폼 연결</strong><span>대화가 있는 곳을 연결해요</span></div><div class="welcome-step"><small>02</small><strong>수집 규칙 만들기</strong><span>이모지와 분류를 정해요</span></div><div class="welcome-step"><small>03</small><strong>메시지 골라 담기</strong><span>메신저에서 이모지를 눌러요</span></div></div><button type="button" class="primary" data-go="connections">플랫폼 연결하기 →</button></div></main>`;
}
function connectionsView() {
  const cards = Object.entries(providers).map(([key,provider]) => {
    const status = connections[key];
    const label = { NONE: provider.description, CONNECTED: '연결됨 · 예시 공간', ERROR: '연결 확인 필요 · 예시 공간', DISCONNECTED: '연결 해제됨 · 예시 공간' }[status];
    const action = status === 'NONE' ? `${provider.name} 연결하기` : status === 'ERROR' ? '연결 문제 보기' : '연결 상세 보기';
    return `<article class="card connection-card"><div class="connection-top"><span class="platform-icon">${provider.initial}</span>${status !== 'NONE' ? `<span class="status ${status === 'ERROR' ? 'error' : ''}">${status === 'CONNECTED' ? '연결됨' : status === 'ERROR' ? '확인 필요' : '해제됨'}</span>` : ''}</div><h2>${provider.name}</h2><p>${label}</p><button type="button" class="secondary" data-action="${status === 'NONE' ? 'connect' : 'open-connection'}" data-provider="${key}">${action}</button></article>`;
  }).join('');
  return shell(`${pageHead('CONNECT','플랫폼 연결','중요한 대화가 있는 곳을 연결해 주세요. 연결한 계정의 메시지만 골라 담을 수 있어요.')}
    <div class="connection-grid">${cards}</div><div class="info-panel"><strong>메시지는 언제 저장되나요?</strong><p>연결 후 정한 이모지를 직접 누른 메시지만 보관함에 들어옵니다. 연결을 해제해도 이미 저장된 메시지는 유지됩니다.</p></div>`, 'connections');
}
function connectionDetailView() {
  const provider = providers[selectedConnection];
  const status = screen === 'connection-error' ? 'ERROR' : connections[selectedConnection];
  if (status === 'NONE') return connectionsView();
  const stateLabel = { CONNECTED: '정상 연결', ERROR: '재연결 필요', DISCONNECTED: '연결 해제됨' }[status];
  const stateText = status === 'CONNECTED' ? '새로 누르는 이모지의 메시지를 수집할 준비가 됐어요.' : status === 'ERROR' ? '인증 정보에 문제가 생겨 새 메시지 수집이 잠시 멈췄어요. 다시 연결하면 대기 중인 이벤트를 처리할 수 있어요.' : '새 메시지는 수집하지 않습니다. 이미 저장한 메시지는 보관함에 남아 있어요.';
  const action = status === 'CONNECTED' ? '<button type="button" class="primary" data-go="rules">수집 규칙 보기 →</button>' : '<button type="button" class="primary" data-action="reconnect">다시 연결하기 →</button>';
  return shell(`${pageHead('CONNECTION',`${provider.name} 연결 상세`,'이 공간의 연결 상태와 수집 준비를 확인하세요.',`<button type="button" class="secondary" data-go="connections">목록으로</button>`)}
    <div class="detail-layout"><section class="card connection-detail-card"><div class="connection-title"><span class="platform-icon">${provider.initial}</span><div><h2>${provider.name} · 예시 공간</h2><p>내 계정으로 연결</p></div></div><div class="state-box ${status === 'ERROR' ? 'error' : ''}"><strong><span class="status-dot"></span>${stateLabel}</strong><p>${stateText}</p></div><dl class="facts"><dt>플랫폼</dt><dd>${provider.name}</dd><dt>공간</dt><dd>예시 공간</dd><dt>연결 시각</dt><dd>2026. 11. 15. 오후 2:05</dd></dl></section><aside class="card detail-side"><h3>다음 단계</h3><p>${status === 'CONNECTED' ? '수집 규칙을 정한 뒤 메신저에서 이모지를 누르면 보관함에 메시지가 쌓여요.' : '연결을 다시 완료하면 새 메시지 수집을 이어갈 수 있어요.'}</p>${action}${status === 'CONNECTED' ? '<button type="button" class="text-button danger-text" data-action="disconnect">연결 해제</button>' : ''}</aside></div>`, 'connections');
}
function rulesView() {
  const available = Object.keys(connections).filter(key => connections[key] !== 'NONE');
  if (!available.length) {
    return shell(`${pageHead('REACTION RULES','수집 규칙','연결마다 사용할 이모지와 분류를 정할 수 있어요.')}
      <div class="card empty-card"><div><div class="empty-icon"><img src="assets/pickip-icon-main.png" alt=""></div><h2>먼저 플랫폼을 연결해 주세요</h2><p>연결된 플랫폼별로 이모지 규칙을 만들 수 있어요.</p><button type="button" class="primary" data-go="connections">플랫폼 연결하기</button></div></div>`, 'rules');
  }
  if (connections[selectedConnection] === 'NONE') selectedConnection = available[0];
  const currentRules = ruleSets[selectedConnection];
  const options = available.map(key => `<option value="${key}" ${selectedConnection === key ? 'selected' : ''}>${providers[key].name} · 예시 공간</option>`).join('');
  const cards = presets.map(preset => `<div class="preset-card"><span class="preset-emoji">${preset.emoji}</span><div><strong>${preset.name}</strong><small>${preset.detail}</small></div><button type="button" data-action="toggle-rule" data-category="${preset.category}" class="${currentRules.has(preset.category) ? 'added' : ''}" aria-pressed="${currentRules.has(preset.category)}">${currentRules.has(preset.category) ? '등록됨' : '추가'}</button></div>`).join('');
  const custom = customRules[selectedConnection].map((rule,index) => `<div class="custom-rule-row"><span><strong>${escapeHtml(rule.emoji)}</strong><small>분류: ${categoryNames[rule.category]}</small></span><button type="button" data-action="delete-rule" data-index="${index}">삭제</button></div>`).join('');
  return shell(`${pageHead('REACTION RULES','수집 규칙','정한 이모지를 메시지에 누르면 해당 분류로 저장해요.',`<button type="button" class="primary" data-go="rule-editor">＋ 이모지 직접 추가</button>`)}
    <div class="rules-layout"><section class="card rules-main"><label class="field-label" for="rule-connection">적용할 연결</label><select class="select-input" id="rule-connection">${options}</select><div class="rules-intro"><h2>추천 규칙</h2><span class="small muted">눌러서 추가하거나 해제할 수 있어요</span></div><div class="preset-grid">${cards}</div>${custom ? `<div class="rules-intro"><h2>직접 추가한 규칙</h2></div>${custom}` : ''}</section><aside class="card rules-side"><h3>어떻게 저장되나요?</h3><p>규칙을 만든 뒤 메신저에서 이모지를 누르면, 해당 메시지 한 건만 PICKIP으로 가져옵니다.</p><div class="mini-step"><b>01</b> 연결한 플랫폼에서 이모지 선택</div><div class="mini-step"><b>02</b> 메시지 본문을 보관함에 저장</div><div class="mini-step"><b>03</b> 정한 분류로 다시 찾기</div><p style="margin-top:15px">규칙 변경은 새로 누르는 이모지부터 적용됩니다.</p></aside></div>`, 'rules');
}
function ruleEditorView() {
  const discord = selectedConnection === 'DISCORD';
  const help = discord ? 'Discord 유니코드 이모지 또는 custom:이모지ID를 입력해 주세요.' : `${providers[selectedConnection].name}의 이모지 이름을 콜론 없이 입력해 주세요.`;
  const placeholder = discord ? '✅ 또는 custom:123456789' : 'white_check_mark';
  return shell(`${pageHead('NEW RULE','이모지 규칙 추가',`${providers[selectedConnection].name}에서 누를 이모지와 저장할 분류를 연결해 주세요.`)}
    <section class="card form-card"><label class="field-label" for="custom-emoji">이모지</label><input class="text-input" id="custom-emoji" type="text" maxlength="120" placeholder="${placeholder}" autocomplete="off"><p class="field-help">${help}</p><label class="field-label" for="custom-category">저장할 분류</label><select class="select-input" id="custom-category">${Object.entries(categoryNames).map(([key,label]) => `<option value="${key}">${label}</option>`).join('')}</select><div class="form-actions"><button type="button" class="primary" data-action="save-custom-rule">규칙 저장하기</button><button type="button" class="secondary" data-go="rules">취소</button></div></section>`, 'rules');
}
function visibleMessages() {
  return messages.filter(message => !deletedIds.has(message.id) &&
    (categoryFilter === 'ALL' || message.categories.includes(categoryFilter)) &&
    (providerFilter === 'ALL' || message.provider === providerFilter));
}
function selectedMessage() {
  return messages.find(message => message.id === selectedId && !deletedIds.has(message.id)) || messages.find(message => !deletedIds.has(message.id));
}
function messageRows() {
  const rows = visibleMessages();
  if (!rows.length) return '<div class="empty-card" style="min-height:260px"><div><h2>이 조건에 맞는 메시지가 없어요</h2><p>다른 분류나 플랫폼을 선택해 보세요.</p></div></div>';
  return rows.map(message => `<button type="button" class="message-row ${message.id === selectedId ? 'selected' : ''}" data-action="select-message" data-id="${message.id}" aria-label="${message.provider}, ${message.title}"><span class="source-initial">${providers[message.provider].initial}</span><span class="message-copy"><span class="message-meta"><strong>${message.provider}</strong><span>· #${message.channel}</span><time>${message.time}</time></span><span class="message-text">${message.text.replaceAll('\n',' ')}</span><span>${tags(message.categories)}</span></span></button>`).join('');
}
function facts(message) {
  return [['플랫폼',message.provider],['공간',message.workspace],['채널',`#${message.channel}`],['작성자',message.author],['작성 시각',message.created],['수집 시각',message.captured]].map(([key,value]) => `<dt>${key}</dt><dd>${value}</dd>`).join('');
}
function detailPane(message) {
  if (!message) return '<section class="card detail-card"><div class="detail-card-body">메시지를 선택해 주세요.</div></section>';
  return `<section class="card detail-card"><div class="detail-card-head">메시지 상세</div><div class="detail-card-body"><span class="detail-kicker">PICKED MESSAGE</span><h2>${message.title}</h2><p class="detail-message">${message.text}</p><div class="divider"></div><div class="detail-section"><div class="section-line"><p class="section-label">분류</p><button type="button" class="text-button" data-go="category-edit">수정</button></div><div>${tags(message.categories)}</div></div><div class="detail-section"><p class="section-label">출처와 기록</p><dl class="facts">${facts(message)}</dl></div></div><div class="detail-card-foot"><button type="button" class="primary" data-go="detail">상세 전체 보기</button><small>예시 데이터에는 원본 링크가 없습니다.</small></div></section>`;
}
function inboxView(empty = false) {
  const filters = [['ALL','전체'],...Object.entries(categoryNames)].map(([key,label]) => `<button type="button" class="filter-chip ${categoryFilter === key ? 'active' : ''}" data-action="filter-category" data-category="${key}" aria-pressed="${categoryFilter === key}">${label}</button>`).join('');
  const providerOptions = [['ALL','모든 플랫폼'],...Object.entries(providers).map(([key,value])=>[key,value.name])].map(([key,label]) => `<option value="${key}" ${providerFilter === key ? 'selected' : ''}>${label}</option>`).join('');
  if (empty) return shell(`${pageHead('YOUR SPACE','내 보관함','골라 둔 메시지를 한곳에서 다시 꺼내보세요.')}
    <div class="card empty-card"><div><div class="empty-icon"><img src="assets/pickip-icon-main.png" alt=""></div><h2>아직 담긴 메시지가 없어요</h2><p>메신저에서 정해 둔 이모지를 누르면 중요한 메시지가 이곳에 쌓입니다.</p><div class="empty-actions"><button type="button" class="primary" data-go="rules">수집 규칙 확인하기</button><button type="button" class="text-button" data-go="inbox">시안에서 예시 메시지 보기</button></div></div></div>`, 'inbox');
  const current = visibleMessages().find(message => message.id === selectedId) || visibleMessages()[0];
  if (current && current.id !== selectedId) selectedId = current.id;
  return shell(`${pageHead('YOUR SPACE','내 보관함','골라 둔 메시지를 한곳에서 다시 꺼내보세요.')}
    <div class="inbox-layout"><section class="card list-card"><div class="list-top"><div class="list-topline"><h2>저장한 메시지</h2><span>최근 수집 순</span></div><div class="filter-row" role="group" aria-label="카테고리 필터">${filters}</div><select class="provider-filter" id="message-provider" aria-label="플랫폼 필터">${providerOptions}</select></div>${messageRows()}</section>${detailPane(current)}</div>`, 'inbox');
}
function deleteModal() {
  return confirmDelete ? `<div class="modal-backdrop"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="delete-title"><h2 id="delete-title">이 메시지를 삭제할까요?</h2><p>PICKIP 보관함에서 삭제됩니다. 원본 플랫폼의 메시지는 유지돼요.</p><div class="modal-actions"><button type="button" class="secondary" data-action="cancel-delete">취소</button><button type="button" class="primary" data-action="confirm-delete">삭제</button></div></div></div>` : '';
}
function detailView() {
  const message = selectedMessage();
  if (!message) return inboxView(true);
  return shell(`<div class="page-head"><div><button type="button" class="back-link" data-go="inbox">보관함으로</button><p class="eyebrow">PICKED MESSAGE</p><h1 class="title">메시지 상세</h1></div></div><article class="card reading"><span class="detail-kicker">${message.provider} · #${message.channel}</span><h2>${message.title}</h2><p class="detail-message">${message.text}</p><div class="divider"></div><div class="detail-section"><div class="section-line"><p class="section-label">분류</p><button type="button" class="text-button" data-go="category-edit">수정</button></div><div>${tags(message.categories)}</div></div><div class="detail-section"><p class="section-label">출처와 기록</p><dl class="facts">${facts(message)}</dl></div><div class="reading-actions"><button type="button" class="primary" disabled>원본에서 보기 ↗</button><small>예시 데이터에는 원본 링크가 없습니다.</small><button type="button" class="text-button danger-text" data-action="ask-delete" style="margin-left:auto">삭제</button></div></article>${deleteModal()}`, 'inbox');
}
function categoryEditView() {
  const message = selectedMessage();
  if (!message) return inboxView(true);
  const choices = Object.entries(categoryNames).map(([key,label]) => `<label class="check-row"><input type="checkbox" data-category-choice="${key}" ${editingCategories.includes(key) ? 'checked' : ''}>${label}</label>`).join('');
  return shell(`${pageHead('ORGANIZE','분류 바꾸기','필요한 분류를 여러 개 선택할 수 있어요. 모두 해제해도 메시지는 보관함에 남습니다.')}
    <section class="card form-card"><div class="check-list">${choices}</div><div class="form-actions"><button type="button" class="primary" data-action="save-categories">저장하기</button><button type="button" class="secondary" data-go="detail">취소</button></div></section>`, 'inbox');
}
function profileView() {
  return shell(`${pageHead('MY ACCOUNT','내 정보','내 계정과 연결 상태를 확인하세요.')}
    <section class="card profile-card"><div class="profile-header"><span class="avatar">재현</span><div><strong>재현님</strong><small>카카오 계정으로 로그인</small></div></div><div class="profile-links"><button type="button" data-go="connections">연결한 플랫폼 <span>›</span></button><button type="button" data-go="rules">수집 규칙 <span>›</span></button><button type="button" data-action="logout">로그아웃 <span>›</span></button></div><p class="small muted">계정 이름과 사진은 카카오 프로필에서 가져옵니다.</p></section>`, '');
}
function render() {
  const views = {
    login: loginView, 'auth-loading': authLoadingView, welcome: welcomeView,
    connections: connectionsView, 'connection-detail': connectionDetailView,
    'connection-error': connectionDetailView, rules: rulesView, 'rule-editor': ruleEditorView,
    'inbox-empty': () => inboxView(true), inbox: () => inboxView(false),
    detail: detailView, 'category-edit': categoryEditView, profile: profileView
  };
  root.innerHTML = views[screen]();
  switcher.innerHTML = `<span>화면 시안</span><select id="screen-switch" aria-label="시안 화면 선택">${screens.map(([key,label]) => `<option value="${key}" ${screen === key ? 'selected' : ''}>${label}</option>`).join('')}</select>`;
  document.title = `PICKIP — ${screens.find(([key]) => key === screen)[1]}`;
}
function go(next) {
  if (!validScreens.has(next)) return;
  if (next === 'category-edit' && selectedMessage()) editingCategories = [...selectedMessage().categories];
  if (next !== 'detail') confirmDelete = false;
  screen = next;
  const url = new URL(window.location.href);
  url.searchParams.set('screen', next);
  window.history.replaceState(null, '', url);
  render();
  window.scrollTo(0,0);
}
function toast(message) {
  document.querySelector('.toast')?.remove();
  const element = document.createElement('div');
  element.className = 'toast';
  element.textContent = message;
  document.body.append(element);
  window.setTimeout(() => element.remove(), 3200);
}
document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.go) { go(button.dataset.go); return; }
  const action = button.dataset.action;
  if (action === 'login') {
    go('auth-loading');
    window.setTimeout(() => { if (screen === 'auth-loading') go('welcome'); }, 900);
  }
  if (action === 'connect') {
    const key = button.dataset.provider;
    connections[key] = 'CONNECTED';
    selectedConnection = key;
    go('connection-detail');
    toast('시안에서 연결된 상태로 전환했습니다.');
  }
  if (action === 'open-connection') {
    selectedConnection = button.dataset.provider;
    go(connections[selectedConnection] === 'ERROR' ? 'connection-error' : 'connection-detail');
  }
  if (action === 'reconnect') {
    connections[selectedConnection] = 'CONNECTED';
    go('connection-detail');
    toast('다시 연결된 상태로 전환했습니다.');
  }
  if (action === 'disconnect') {
    connections[selectedConnection] = 'DISCONNECTED';
    go('connections');
    toast('연결을 해제했습니다. 저장된 메시지는 유지됩니다.');
  }
  if (action === 'toggle-rule') {
    const set = ruleSets[selectedConnection];
    const key = button.dataset.category;
    if (set.has(key)) set.delete(key); else set.add(key);
    render();
  }
  if (action === 'save-custom-rule') {
    const emoji = document.getElementById('custom-emoji').value.trim();
    const category = document.getElementById('custom-category').value;
    if (!emoji) { toast('이모지 값을 입력해 주세요.'); return; }
    if (customRules[selectedConnection].some(rule => rule.emoji === emoji)) { toast('이미 추가한 이모지입니다.'); return; }
    customRules[selectedConnection].push({ emoji, category });
    go('rules');
    toast('규칙을 추가했습니다.');
  }
  if (action === 'delete-rule') {
    customRules[selectedConnection].splice(Number(button.dataset.index), 1);
    render();
  }
  if (action === 'filter-category') {
    categoryFilter = button.dataset.category;
    render();
  }
  if (action === 'select-message') {
    selectedId = Number(button.dataset.id);
    if (singlePane.matches) go('detail'); else render();
  }
  if (action === 'save-categories') {
    selectedMessage().categories = [...editingCategories];
    go('detail');
    toast('분류를 변경했습니다.');
  }
  if (action === 'ask-delete') { confirmDelete = true; render(); }
  if (action === 'cancel-delete') { confirmDelete = false; render(); }
  if (action === 'confirm-delete') {
    deletedIds.add(selectedId);
    confirmDelete = false;
    go(messages.every(message => deletedIds.has(message.id)) ? 'inbox-empty' : 'inbox');
    toast('시안에서 메시지를 삭제했습니다.');
  }
  if (action === 'logout') {
    connections = { SLACK: 'NONE', DISCORD: 'NONE', MATTERMOST: 'NONE' };
    ruleSets = { SLACK: new Set(), DISCORD: new Set(), MATTERMOST: new Set() };
    customRules = { SLACK: [], DISCORD: [], MATTERMOST: [] };
    go('login');
  }
});
document.addEventListener('change', event => {
  if (event.target.id === 'screen-switch') {
    const next = event.target.value;
    if (!['login','auth-loading','welcome','connections'].includes(next)) {
      connections.SLACK = next === 'connection-error' ? 'ERROR' : 'CONNECTED';
      selectedConnection = 'SLACK';
    }
    go(next);
  }
  if (event.target.id === 'rule-connection') { selectedConnection = event.target.value; render(); }
  if (event.target.id === 'message-provider') { providerFilter = event.target.value; render(); }
  if (event.target.dataset.categoryChoice) {
    const key = event.target.dataset.categoryChoice;
    if (event.target.checked && !editingCategories.includes(key)) editingCategories.push(key);
    if (!event.target.checked) editingCategories = editingCategories.filter(value => value !== key);
  }
});
render();
