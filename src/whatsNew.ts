// ════════════════════════════════════════════════════════
// whatsNew.ts — 새로 바뀐 점
//  앱을 고쳐 내보낼 때마다 NOTES 맨 앞에 한 묶음을 더한다 (id는 날짜, 새것이 앞).
//  홈에는 아직 안 본 묶음이 있을 때만 카드가 한 번 뜨고, 프로필에서는 언제든 다시 본다.
//  처음 쓰는 사람에게는 예전 소식을 띄우지 않는다: 처음 열 때 가장 새 묶음을 본 것으로 둔다.
// ════════════════════════════════════════════════════════
import { openSheet, closeSheet, escapeHtml as esc } from './utils';
import { icon } from './money/icons';

export interface Note { id: string; title: string; items: string[] }

/** 새 묶음을 맨 앞에 더한다. 문장은 쓰는 사람 눈높이로 짧게 */
export const NOTES: Note[] = [
  {
    id: '2026-12-21',
    title: '카드와 고정 항목이 덜 헷갈려요',
    items: [
      '고정 항목에 시작월을 정할 수 있어요. 그 앞 달에는 지출로 남지 않아요',
      '체크카드는 결제일을 묻지 않아요. 쓰는 날 통장에서 바로 빠져요',
      '통장에서 나가는 카드값은 분류를 카드대금으로 고르면 지출에 두 번 들어가지 않아요',
      '카드 관리 화면에 신용카드 기록하는 방법을 적어 두었어요',
    ],
  },
  {
    id: '2026-12-20',
    title: '고정 항목과 카드 문자가 더 똑똑해졌어요',
    items: [
      '이번 달 수입과 지출에 아직 안 들어오고 안 나간 예정 금액이 얼마인지 같이 보여요',
      '자동차세, 보험료처럼 해마다 한 번 나가는 돈은 반복을 매년으로 넣으면 돼요',
      '고정 항목 금액을 바꿀 때 이번 달부터만 바꿀 수 있어요. 지난 달 통계는 그대로예요',
      '카드 문자를 붙여 넣으면 카드사 이름으로 내 카드를 알아서 골라요',
      '결제 취소, 환불 문자는 원래 결제를 지우거나 환급으로 넣어요',
      '운동 세트를 누르면 무게와 횟수를 고칠 수 있어요',
    ],
  },
  {
    id: '2026-12-19',
    title: '기록이 더 빠르고 안전해졌어요',
    items: [
      '오프라인에서 적은 가계부도 다음에 켜면 그대로 올라가요',
      '가계부 결제수단은 지난번에 쓴 카드로 시작하고, 고친 기록도 되돌릴 수 있어요',
      '예산은 다음 달에도 그대로 이어져요. 고치면 그 달부터 바뀌어요',
      '날짜 시트에서 앞뒤 날로 넘기고, 다른 달을 보다가 이번 달로 바로 돌아와요',
      '검색에서 6,100처럼 쉼표 넣은 금액도 찾고, 결과를 누르면 그 기록이 바로 열려요',
      '+ 기록에서 물을 누르면 바로 한 잔 더해요',
      '공부 타이머가 도는 동안 다른 화면 아래에 공부 중 표시가 떠요. 재는 중에 과목도 바꿀 수 있어요',
      '복습 채점을 잘못 눌렀으면 되돌리기로 고쳐요',
    ],
  },
  {
    id: '2026-12-18',
    title: '홈에서 월급날까지 하루에 쓸 돈이 보여요',
    items: [
      '잔고와 월급날을 넣어 두면 홈 자금 카드에 월급날까지 하루에 써도 되는 돈이 떠요. 월급날 전에 나갈 고정 지출은 미리 빼요',
      '가계부 입력창 위에 자주 적은 것이 떠요. 한 번 누르면 분류, 내용, 금액이 채워져요',
      '처음 시작에서 돈을 맨 앞에 두었어요',
    ],
  },
  {
    id: '2026-12-17',
    title: '백업과 기록이 더 편해졌어요',
    items: [
      '백업 내보내기에 건강, 성장 기록까지 한 파일로 담겨요. 불러온 뒤에도 잠깐 되돌릴 수 있어요',
      '가계부에 적으면 무엇을 얼마 적었는지 알려 주고, 바로 실행 취소할 수 있어요',
      '시트 위 손잡이를 아래로 끌면 닫혀요',
      '가계부 메뉴가 칩 한 줄로 정리됐어요. 달력과 내역은 월 이동 옆 아이콘으로 바꿔요',
      '+ 기록에서 운동, 체중, 물, 수면을 그림으로 바로 고를 수 있어요',
    ],
  },
  {
    id: '2026-12-16',
    title: '자산 화면이 새로워졌어요',
    items: [
      '자산을 누르면 금액 흐름 그래프와 최근 바뀐 금액, 적금 만기를 한 화면에서 봐요',
      '자세히 보기에서 금액만 바로 고칠 수 있어요. ±10만원 버튼도 있어요',
      '한 달 전보다 얼마 늘었는지 자산마다 보여 줘요',
      '오래 안 고친 자산은 알려 드려요. 금액 한꺼번에 업데이트로 한 번에 맞출 수 있어요',
      '자산 추가는 유형부터 고르면 용도를 알아서 골라 줘요',
    ],
  },
  {
    id: '2026-12-15',
    title: '알림이 더 똑똑해졌어요',
    items: [
      '예적금 만기 일주일 전과 전날, 카드 실적을 못 채운 채 말일이 다가오면 알려 드려요',
      '건강: 병원 가기 전날, 오늘 영양제를 덜 챙겼으면 밤 9시에 한 번 알려 드려요',
      '공부: 시험 일주일 전과 전날, 복습 카드가 20장 넘게 밀리면 알려 드려요',
      '설정 → 알림에서 건강 알림과 공부 알림을 따로 끄고 켤 수 있어요',
      '적금 금액을 매달 낸 돈만큼 알아서 늘릴 수 있어요. 만기 돈을 가계부 통장으로 받는다고 하면 잔고 예측에도 넣어요',
      '11월과 12월엔 홈에 올해 카드 공제가 얼마쯤인지 보여 줘요',
    ],
  },
  {
    id: '2026-12-14',
    title: '건강검진, 병원 기록, 과목별 점수, 예적금 만기',
    items: [
      '건강 → 목표에서 건강검진 결과를 적으면 항목마다 정상, 경계, 주의로 나누고 지난 검진보다 얼마나 바뀌었는지 보여 줘요',
      '건강 → 기록에서 병원 다녀온 날, 진료과, 비용, 다음 방문일을 남겨요. 다음 방문일이 다가오면 오늘 화면에서 알려 줘요',
      '공부 → 복습 카드를 한꺼번에 붙여 넣을 수 있어요. 한 줄에 한 장, 앞면과 뒷면은 탭이나 " - "로 나눠요',
      '모의고사 점수를 과목별로 적으면 약한 과목과 지난번보다 바뀐 점수를 알려 줘요. 과락 기준을 정하면 위험한 과목도 표시해요',
      '자금 → 자산에서 적금/예금에 금리와 만기일을 적으면 세후 만기 수령액을 계산해요',
    ],
  },
  {
    id: '2026-12-13',
    title: '식사와 혈압, 단원 회독, 카드 공제 어림',
    items: [
      '건강 → 오늘에서 아침, 점심, 저녁, 간식을 체크하고 단백질을 적어요. 몸무게로 하루 단백질 목표를 잡아 줘요',
      '안정시 심박과 혈압을 적으면 대한고혈압학회 기준으로 어느 단계인지 알려 줘요',
      '통계에서 최근 단백질 평균, 아침을 거른 날, 30일 혈압 평균과 심박 변화를 볼 수 있어요',
      '공부 → 목표에서 시험 목표마다 단원을 붙여 넣고, 눌러서 회독을 셀 수 있어요. 다음에 볼 단원과 하루에 볼 양도 알려 줘요',
      '공부를 마칠 때 휴대폰, 졸림, 소음 같은 방해 요소를 고르면, 통계에서 무엇이 가장 자주 방해했는지 보여 줘요',
      '자금 → 고정 항목 → 카드 관리에서 총급여를 넣으면 올해 카드로 받을 연말정산 공제를 어림해 줘요',
    ],
  },
  {
    id: '2026-12-12',
    title: '건강, 공부 기록 더 자세히, 돈 계산 점검',
    items: [
      '건강 → 오늘에서 잔 시각, 깬 시각, 잠의 질을 적으면 수면 시간을 알아서 계산하고 잠드는 시간이 고른지 알려 줘요',
      '영양제와 약을 체크하면 최근 7일 동안 얼마나 챙겼는지 보여 줘요',
      '유산소 운동에 거리를 적으면 페이스와 주간 합계를 계산해요',
      '카페인, 술, 아픈 곳을 적으면 통계에서 그날 밤 수면과 비교해 줘요',
      '공부 → 목표에서 듣는 강의 진도를 적고, 오늘 화면에서 +1강으로 바로 올려요',
      '공부를 마치면 집중도를 1~5로 남기고, 통계에서 어느 시간대에 집중이 잘 되는지 봐요',
      '독서 → 책마다 밑줄 친 문장과 메모를 쪽수와 함께 남겨요',
      '복습 카드에 틀린 까닭을 고르면 어떤 실수가 많은지 나눠 보여 줘요',
      '결제 수단을 고를 때 카드마다 실적까지 얼마 남았는지 보여 줘요',
      '월말 예상, 위시 구매 시뮬레이션, 비상금 개월 수, 지난달 비교, 구독 합계 계산을 다시 점검해 고정 지출이 두 번 빠지거나 빠지는 일을 막았어요',
    ],
  },
  {
    id: '2026-12-11',
    title: '가계부 통장 연동, 통장 여러 개',
    items: [
      '자산 탭에서 가계부 잔고를 \'가계부 통장\'으로 넣으면, 기록할 때마다 자산 금액이 알아서 바뀌어요',
      '이미 적어 둔 통장과 연결하거나, 자산 수정 화면에서 \'가계부 잔고와 연결\'을 켤 수도 있어요',
      '내역 불러오기에서 어느 통장 내역인지 고를 수 있어요. 지출과 수입은 가계부에 함께 모으고, 잔액은 그 통장 자산에만 반영해요',
      '내 이름을 적어 두면 내 통장끼리 옮긴 돈을 찾아 지출과 수입에서 빼요',
      '기록 한꺼번에 지우기는 \'삭제\'라고 직접 입력해야 지워져요',
      '고정 수입, 지출과 같은 달에 실제 기록이 들어오면 한 번만 세요. 고정 항목은 줄을 그어 보여 줘요',
      '가계부 → 기록 점검에서 겹쳐 들어간 기록과 내 통장끼리 옮긴 돈을 찾아 한 번에 고쳐요',
      '내역 화면에서 통장별로 걸러 볼 수 있어요',
      '자산 탭의 통장 쪼개기 카드가 생활비, 비상금, 저축에 얼마씩 두면 좋을지 알려 줘요',
      '카드로 쓴 걸 적어 두고 은행 내역을 불러와도, 카드대금이 잔고에서 두 번 빠지지 않아요',
      '카드 관리에서 카드마다 실적 조건을 적으면, 이번 달 얼마 썼고 얼마 더 써야 하는지 보여 줘요',
      '이체나 저축, 투자로 기록할 때 받는 통장을 고르면 그 자산 금액도 같이 늘어요. 순자산이 줄어든 것처럼 보이지 않아요',
    ],
  },
  {
    id: '2026-12-10',
    title: '가계부 기록 한꺼번에 지우기',
    items: [
      '자금 → 가계부 → 달력 아래 \'기록 한꺼번에 지우기\'에서 한 달, 한 해, 모든 기간을 골라 지울 수 있어요',
      '파일로 불러온 기록만 골라 지울 수도 있어요. 불러오기를 여러 번 해서 겹쳤을 때 써 보세요',
      '지운 직후에는 실행 취소로 되돌릴 수 있어요',
      '카드 명세서 엑셀을 불러올 때 할부 남은 돈을 통장 잔고로 잘못 읽던 문제를 고쳤어요',
      '첫 장이 청구요약인 카드 명세서도 거래 표가 있는 장을 찾아 읽어요',
    ],
  },
  {
    id: '2026-12-09',
    title: '테스트 시작, 고마워요',
    items: [
      '프로필의 의견 보내기로 오류나 바라는 점을 바로 메일로 보낼 수 있어요',
      '밝은 테마에서 자금 홈 잔고 카드 색이 제대로 보이게 고쳤어요',
      '몇 년 치 가계부도 가볍게 불러오도록 저장 방식을 바꿨어요',
      '프로필에서 전자명함을 만들고 받은 명함을 모아 볼 수 있어요',
    ],
  },
];

export const SEEN_KEY = 'jalsalja_wn_seen';

/** 홈에 띄울 묶음. 본 적 없는 사람(seen이 null)에게는 띄우지 않는다 */
export function unseenNote(notes: Note[], seen: string | null): Note | null {
  const top = notes[0];
  if (!top || seen === null) return null;
  return top.id > seen ? top : null;
}

function readSeen(): string | null {
  try { return localStorage.getItem(SEEN_KEY); } catch { return null; }
}
function writeSeen(id: string) {
  try { localStorage.setItem(SEEN_KEY, id); } catch { /* 저장이 막혀도 앱은 돈다 */ }
}

/** 처음 여는 기기면 지금 묶음까지 본 것으로 둔다 */
function ensureSeen(): string | null {
  const s = readSeen();
  if (s === null && NOTES[0]) { writeSeen(NOTES[0].id); return null; }
  return s;
}

export function markSeen() {
  if (NOTES[0]) writeSeen(NOTES[0].id);
}

/** 날짜 id를 '12월 9일'로 */
export function noteDate(id: string): string {
  const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(id);
  return m ? `${Number(m[1])}월 ${Number(m[2])}일` : id;
}

/** 홈 카드 HTML (없으면 빈 글자) */
export function whatsNewCardHTML(demo = false): string {
  if (demo) return '';
  const n = unseenNote(NOTES, ensureSeen());
  if (!n) return '';
  return `<div class="wn-card">
      <button type="button" class="wn-open" data-wn="open">
        <span class="wn-ic" aria-hidden="true">${icon('sparkle', 18)}</span>
        <span class="wn-tx"><small>새로 바뀐 점</small><b>${esc(n.title)}</b></span>
      </button>
      <button type="button" class="wn-x" data-wn="close" aria-label="새로 바뀐 점 닫기">${icon('close', 16)}</button>
    </div>`;
}

const SHEET = 'whatsnew-sheet';

function ensureSheet() {
  if (document.getElementById(SHEET)) return;
  const el = document.createElement('div');
  el.className = 'sheet-overlay imp-overlay cd-overlay';
  el.id = SHEET;
  el.innerHTML = `
    <div class="sheet-panel imp-panel cd-panel wn-panel" role="dialog" aria-modal="true" aria-labelledby="wn-t">
      <div class="sheet-handle"></div>
      <header class="imp-head">
        <span></span>
        <h2 id="wn-t">새로 바뀐 점</h2>
        <button type="button" class="imp-icon-btn" data-wn="sheet-close" aria-label="닫기">${icon('close', 20)}</button>
      </header>
      <div class="imp-body cd-body" id="wn-body"></div>
    </div>`;
  document.body.appendChild(el);
  el.addEventListener('click', (e) => {
    if (e.target === el || (e.target as HTMLElement).closest('[data-wn="sheet-close"]')) closeSheet(SHEET);
  });
}

export function notesHTML(notes: Note[]): string {
  return notes.map((n, i) => `
    <section class="wn-note${i === 0 ? ' latest' : ''}">
      <h3><span>${esc(noteDate(n.id))}</span>${esc(n.title)}</h3>
      <ul>${n.items.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
    </section>`).join('');
}

export function openWhatsNew() {
  ensureSheet();
  const body = document.getElementById('wn-body');
  if (body) body.innerHTML = `${notesHTML(NOTES)}<p class="cd-note">불편한 점은 프로필의 의견 보내기로 알려 주세요.</p>`;
  markSeen();
  openSheet(SHEET);
}
