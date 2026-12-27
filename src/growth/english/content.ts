// 영어 레슨 내용 (잘살자가 직접 쓴 생활 영어). 단원마다 단어 8개, 문장 6개
//  단어 id는 단원 id와 영어로 만든다: 저장된 기록이 내용 순서와 상관없이 이어진다

import { MORE } from './content2';
import { UPPER } from './content3';
import { DECKS } from './decks';
import type { Deck } from './parse';

export interface Word {
  /** 단원 안에서 고유한 영어 (표제어) */
  en: string;
  ko: string;
  /** 다른 뜻으로 맞게 친 답 (쓰기 문제) */
  alt?: string[];
  ex: string;
  exKo: string;
  /** 예문에서 이 단어가 쓰인 모양 (바뀌거나 떨어진 구동사: turn ... down) */
  gap?: string[];
}

export interface Sentence {
  en: string;
  ko: string;
  /** 같은 뜻의 다른 순서 (조립 문제에서도 정답) */
  alt?: string[];
}

export interface Tip { title: string; body: string; ex: { en: string; ko: string }[] }
export interface TalkLine { who: 'A' | 'B'; en: string; ko: string }
export interface Talk { place: string; lines: TalkLine[]; qs: { q: string; opts: string[] }[] }

export interface Unit {
  id: string;
  title: string;
  /** 단원 그림 (이모지 대신 짧은 한 글자) */
  mark: string;
  level: 'A1' | 'A2' | 'B1' | 'B2';
  words: Word[];
  sentences: Sentence[];
}

const BASE: Unit[] = [
  {
    id: 'hello', title: '첫 인사', mark: '👋', level: 'A1',
    words: [
      { en: 'hello', ko: '안녕하세요', ex: 'Hello, I am Minji.', exKo: '안녕하세요, 저는 민지예요.' },
      { en: 'name', ko: '이름', ex: 'What is your name?', exKo: '이름이 뭐예요?' },
      { en: 'nice', ko: '좋은, 반가운', ex: 'Nice to meet you.', exKo: '만나서 반가워요.' },
      { en: 'meet', ko: '만나다', ex: 'Let\'s meet again.', exKo: '또 만나요.' },
      { en: 'morning', ko: '아침', ex: 'Good morning!', exKo: '좋은 아침이에요!' },
      { en: 'thank you', ko: '고마워요', ex: 'Thank you so much.', exKo: '정말 고마워요.' },
      { en: 'sorry', ko: '미안해요', ex: 'I am sorry, I am late.', exKo: '늦어서 미안해요.' },
      { en: 'goodbye', ko: '잘 가요', alt: ['bye'], ex: 'Goodbye, see you tomorrow.', exKo: '잘 가요, 내일 봐요.' },
    ],
    sentences: [
      { en: 'Hello, my name is Jisu.', ko: '안녕하세요, 제 이름은 지수예요.' },
      { en: 'Nice to meet you.', ko: '만나서 반가워요.' },
      { en: 'What is your name?', ko: '이름이 뭐예요?' },
      { en: 'Good morning, how are you?', ko: '좋은 아침이에요, 잘 지내요?' },
      { en: 'I am fine, thank you.', ko: '잘 지내요, 고마워요.' },
      { en: 'See you tomorrow.', ko: '내일 봐요.' },
    ],
  },
  {
    id: 'family', title: '나와 가족', mark: '🏠', level: 'A1',
    words: [
      { en: 'family', ko: '가족', ex: 'I love my family.', exKo: '저는 우리 가족을 사랑해요.' },
      { en: 'mother', ko: '어머니', alt: ['mom'], ex: 'My mother is a teacher.', exKo: '우리 어머니는 선생님이에요.' },
      { en: 'father', ko: '아버지', alt: ['dad'], ex: 'My father likes fishing.', exKo: '우리 아버지는 낚시를 좋아해요.' },
      { en: 'brother', ko: '형제, 오빠, 형, 남동생', ex: 'I have one brother.', exKo: '저는 남자 형제가 한 명 있어요.' },
      { en: 'sister', ko: '자매, 언니, 누나, 여동생', ex: 'My sister lives in Busan.', exKo: '제 여자 형제는 부산에 살아요.' },
      { en: 'wife', ko: '아내', ex: 'This is my wife.', exKo: '이쪽은 제 아내예요.' },
      { en: 'husband', ko: '남편', ex: 'My husband cooks dinner.', exKo: '제 남편이 저녁을 해요.' },
      { en: 'child', ko: '아이', alt: ['kid'], ex: 'We have one child.', exKo: '우리는 아이가 한 명 있어요.' },
    ],
    sentences: [
      { en: 'I have a big family.', ko: '저는 대가족이에요.' },
      { en: 'This is my mother.', ko: '이쪽은 우리 어머니예요.' },
      { en: 'My brother is a student.', ko: '제 남동생은 학생이에요.' },
      { en: 'Do you have any children?', ko: '아이가 있어요?' },
      { en: 'My wife works at a bank.', ko: '제 아내는 은행에서 일해요.' },
      { en: 'We live in Seoul.', ko: '우리는 서울에 살아요.' },
    ],
  },
  {
    id: 'cafe', title: '카페에서', mark: '☕', level: 'A1',
    words: [
      { en: 'coffee', ko: '커피', ex: 'I drink coffee every day.', exKo: '저는 매일 커피를 마셔요.' },
      { en: 'water', ko: '물', ex: 'Can I have some water?', exKo: '물 좀 주시겠어요?' },
      { en: 'cup', ko: '컵, 잔', ex: 'One cup of tea, please.', exKo: '차 한 잔 주세요.' },
      { en: 'hot', ko: '뜨거운', ex: 'This coffee is very hot.', exKo: '이 커피는 아주 뜨거워요.' },
      { en: 'iced', ko: '차가운 (얼음을 넣은)', ex: 'An iced latte, please.', exKo: '아이스 라테 주세요.' },
      { en: 'small', ko: '작은', ex: 'A small one, please.', exKo: '작은 걸로 주세요.' },
      { en: 'large', ko: '큰', alt: ['big'], ex: 'Can I get a large size?', exKo: '큰 사이즈로 될까요?' },
      { en: 'please', ko: '주세요, 부탁해요', ex: 'Two americanos, please.', exKo: '아메리카노 두 잔 주세요.' },
    ],
    sentences: [
      { en: 'One iced americano, please.', ko: '아이스 아메리카노 한 잔 주세요.' },
      { en: 'Can I have some water?', ko: '물 좀 주시겠어요?' },
      { en: 'For here or to go?', ko: '드시고 가세요, 가져가세요?' },
      { en: 'To go, please.', ko: '가져갈게요.' },
      { en: 'How much is this?', ko: '이거 얼마예요?' },
      { en: 'I would like a large latte.', ko: '큰 라테로 주세요.' },
    ],
  },
  {
    id: 'time', title: '시간과 날짜', mark: '🕒', level: 'A1',
    words: [
      { en: 'time', ko: '시간', ex: 'What time is it?', exKo: '몇 시예요?' },
      { en: 'today', ko: '오늘', ex: 'I am busy today.', exKo: '저는 오늘 바빠요.' },
      { en: 'tomorrow', ko: '내일', ex: 'See you tomorrow.', exKo: '내일 봐요.' },
      { en: 'yesterday', ko: '어제', ex: 'I was tired yesterday.', exKo: '어제는 피곤했어요.' },
      { en: 'week', ko: '주, 일주일', ex: 'I exercise three times a week.', exKo: '저는 일주일에 세 번 운동해요.' },
      { en: 'weekend', ko: '주말', ex: 'What do you do on the weekend?', exKo: '주말에 뭐 해요?' },
      { en: 'early', ko: '이른, 일찍', ex: 'I get up early.', exKo: '저는 일찍 일어나요.' },
      { en: 'late', ko: '늦은, 늦게', ex: 'Sorry, I am late.', exKo: '미안해요, 늦었어요.' },
    ],
    sentences: [
      { en: 'What time is it now?', ko: '지금 몇 시예요?' },
      { en: 'It is three o\'clock.', ko: '세 시예요.' },
      { en: 'I am free this weekend.', ko: '저는 이번 주말에 한가해요.' },
      { en: 'See you next week.', ko: '다음 주에 봐요.' },
      { en: 'I went to bed late yesterday.', ko: '저는 어제 늦게 잤어요.' },
      { en: 'The meeting is tomorrow morning.', ko: '회의는 내일 아침이에요.' },
    ],
  },
  {
    id: 'day', title: '하루 일과', mark: '🌅', level: 'A1',
    words: [
      { en: 'wake up', ko: '잠에서 깨다', alt: ['get up'], ex: 'I wake up at seven.', exKo: '저는 일곱 시에 일어나요.' },
      { en: 'breakfast', ko: '아침 식사', ex: 'I skip breakfast.', exKo: '저는 아침을 걸러요.' },
      { en: 'work', ko: '일, 일하다', ex: 'I go to work by bus.', exKo: '저는 버스로 출근해요.' },
      { en: 'lunch', ko: '점심 식사', ex: 'Let\'s have lunch together.', exKo: '같이 점심 먹어요.' },
      { en: 'home', ko: '집', ex: 'I go home at six.', exKo: '저는 여섯 시에 집에 가요.' },
      { en: 'dinner', ko: '저녁 식사', ex: 'What is for dinner?', exKo: '저녁은 뭐예요?' },
      { en: 'sleep', ko: '자다, 잠', ex: 'I sleep seven hours.', exKo: '저는 일곱 시간 자요.' },
      { en: 'busy', ko: '바쁜', ex: 'I am busy this week.', exKo: '저는 이번 주에 바빠요.' },
    ],
    sentences: [
      { en: 'I wake up at six thirty.', ko: '저는 여섯 시 반에 일어나요.' },
      { en: 'I take a shower in the morning.', ko: '저는 아침에 샤워해요.' },
      { en: 'I usually eat lunch at noon.', ko: '저는 보통 정오에 점심을 먹어요.' },
      { en: 'I get home at seven.', ko: '저는 일곱 시에 집에 도착해요.' },
      { en: 'I watch TV after dinner.', ko: '저는 저녁 먹고 TV를 봐요.' },
      { en: 'I go to bed at eleven.', ko: '저는 열한 시에 자요.' },
    ],
  },
  {
    id: 'food', title: '식당에서', mark: '🍽️', level: 'A1',
    words: [
      { en: 'menu', ko: '메뉴판, 메뉴', ex: 'Can I see the menu?', exKo: '메뉴판 좀 볼 수 있을까요?' },
      { en: 'order', ko: '주문하다, 주문', ex: 'Are you ready to order?', exKo: '주문하시겠어요?' },
      { en: 'delicious', ko: '맛있는', alt: ['tasty'], ex: 'This soup is delicious.', exKo: '이 국 정말 맛있어요.' },
      { en: 'spicy', ko: '매운', ex: 'Is it spicy?', exKo: '이거 매워요?' },
      { en: 'table', ko: '테이블, 식탁', ex: 'A table for two, please.', exKo: '두 명 자리 주세요.' },
      { en: 'bill', ko: '계산서', alt: ['check'], ex: 'Can we get the bill?', exKo: '계산서 주시겠어요?' },
      { en: 'chicken', ko: '닭고기, 치킨', ex: 'I will have the chicken.', exKo: '저는 치킨으로 할게요.' },
      { en: 'rice', ko: '밥, 쌀', ex: 'Can I get more rice?', exKo: '밥 더 주실 수 있어요?' },
    ],
    sentences: [
      { en: 'A table for two, please.', ko: '두 명 자리 주세요.' },
      { en: 'Can I see the menu?', ko: '메뉴판 좀 볼 수 있을까요?' },
      { en: 'What do you recommend?', ko: '뭘 추천하세요?' },
      { en: 'Not too spicy, please.', ko: '너무 맵지 않게 해 주세요.' },
      { en: 'This is really delicious.', ko: '이거 정말 맛있어요.' },
      { en: 'Can we get the bill, please?', ko: '계산서 주시겠어요?' },
    ],
  },
  {
    id: 'shop', title: '쇼핑', mark: '🛍️', level: 'A1',
    words: [
      { en: 'price', ko: '가격', ex: 'The price is too high.', exKo: '가격이 너무 비싸요.' },
      { en: 'expensive', ko: '비싼', ex: 'This bag is expensive.', exKo: '이 가방은 비싸요.' },
      { en: 'cheap', ko: '싼', ex: 'It is cheap and good.', exKo: '싸고 좋아요.' },
      { en: 'buy', ko: '사다', ex: 'I want to buy a jacket.', exKo: '저는 재킷을 사고 싶어요.' },
      { en: 'size', ko: '크기, 사이즈', ex: 'Do you have a bigger size?', exKo: '더 큰 사이즈 있어요?' },
      { en: 'try on', ko: '입어 보다', ex: 'Can I try this on?', exKo: '이거 입어 봐도 돼요?' },
      { en: 'card', ko: '카드', ex: 'Can I pay by card?', exKo: '카드로 계산해도 돼요?' },
      { en: 'receipt', ko: '영수증', ex: 'Here is your receipt.', exKo: '영수증 여기 있어요.' },
    ],
    sentences: [
      { en: 'How much is this jacket?', ko: '이 재킷 얼마예요?' },
      { en: 'It is too expensive for me.', ko: '저한테는 너무 비싸요.' },
      { en: 'Can I try this on?', ko: '이거 입어 봐도 돼요?' },
      { en: 'Do you have a smaller size?', ko: '더 작은 사이즈 있어요?' },
      { en: 'I will take this one.', ko: '이걸로 할게요.' },
      { en: 'Can I pay by card?', ko: '카드로 계산해도 돼요?' },
    ],
  },
  {
    id: 'way', title: '길 찾기와 교통', mark: '🚇', level: 'A2',
    words: [
      { en: 'station', ko: '역', ex: 'Where is the station?', exKo: '역이 어디예요?' },
      { en: 'bus', ko: '버스', ex: 'I take the bus to work.', exKo: '저는 버스를 타고 출근해요.' },
      { en: 'subway', ko: '지하철', ex: 'The subway is fast.', exKo: '지하철이 빨라요.' },
      { en: 'left', ko: '왼쪽', ex: 'Turn left at the corner.', exKo: '모퉁이에서 왼쪽으로 도세요.' },
      { en: 'right', ko: '오른쪽', ex: 'It is on your right.', exKo: '오른쪽에 있어요.' },
      { en: 'straight', ko: '곧장, 똑바로', ex: 'Go straight for two blocks.', exKo: '두 블록 곧장 가세요.' },
      { en: 'far', ko: '먼', ex: 'Is it far from here?', exKo: '여기서 멀어요?' },
      { en: 'near', ko: '가까운, 근처에', alt: ['close'], ex: 'Is there a bank near here?', exKo: '이 근처에 은행 있어요?' },
    ],
    sentences: [
      { en: 'Where is the subway station?', ko: '지하철역이 어디예요?' },
      { en: 'Go straight and turn left.', ko: '곧장 가서 왼쪽으로 도세요.' },
      { en: 'Is it far from here?', ko: '여기서 멀어요?' },
      { en: 'It is a five-minute walk.', ko: '걸어서 오 분 거리예요.' },
      { en: 'Which bus goes to the airport?', ko: '어느 버스가 공항에 가요?' },
      { en: 'Get off at the next stop.', ko: '다음 정류장에서 내리세요.' },
    ],
  },
  {
    id: 'travel', title: '여행', mark: '✈️', level: 'A2',
    words: [
      { en: 'airport', ko: '공항', ex: 'I am at the airport.', exKo: '저는 공항에 있어요.' },
      { en: 'ticket', ko: '표, 티켓', ex: 'I bought a ticket online.', exKo: '저는 온라인으로 표를 샀어요.' },
      { en: 'passport', ko: '여권', ex: 'Here is my passport.', exKo: '여기 제 여권이요.' },
      { en: 'hotel', ko: '호텔', ex: 'The hotel is near the beach.', exKo: '호텔이 해변 가까이에 있어요.' },
      { en: 'reservation', ko: '예약', alt: ['booking'], ex: 'I have a reservation.', exKo: '예약했어요.' },
      { en: 'room', ko: '방', ex: 'The room is clean.', exKo: '방이 깨끗해요.' },
      { en: 'luggage', ko: '짐, 수하물', alt: ['baggage'], ex: 'Where can I leave my luggage?', exKo: '짐을 어디에 맡길 수 있어요?' },
      { en: 'trip', ko: '여행', ex: 'Have a nice trip!', exKo: '좋은 여행 되세요!' },
    ],
    sentences: [
      { en: 'I have a reservation under Kim.', ko: '김으로 예약했어요.' },
      { en: 'Can I see your passport?', ko: '여권 좀 보여 주시겠어요?' },
      { en: 'What time is checkout?', ko: '체크아웃은 몇 시예요?' },
      { en: 'Can you keep my luggage?', ko: '짐 좀 맡아 주시겠어요?' },
      { en: 'I am here on vacation.', ko: '휴가로 왔어요.' },
      { en: 'How do I get to the hotel?', ko: '호텔에 어떻게 가요?' },
    ],
  },
  {
    id: 'office', title: '회사에서', mark: '💼', level: 'A2',
    words: [
      { en: 'meeting', ko: '회의', ex: 'The meeting starts at ten.', exKo: '회의는 열 시에 시작해요.' },
      { en: 'email', ko: '이메일', ex: 'I will send you an email.', exKo: '이메일 보내 드릴게요.' },
      { en: 'office', ko: '사무실', ex: 'I am in the office.', exKo: '저는 사무실에 있어요.' },
      { en: 'schedule', ko: '일정', ex: 'Let me check my schedule.', exKo: '제 일정을 확인해 볼게요.' },
      { en: 'deadline', ko: '마감일', ex: 'The deadline is Friday.', exKo: '마감은 금요일이에요.' },
      { en: 'coworker', ko: '동료', alt: ['colleague'], ex: 'My coworker is very kind.', exKo: '제 동료는 아주 친절해요.' },
      { en: 'report', ko: '보고서', ex: 'I finished the report.', exKo: '보고서를 끝냈어요.' },
      { en: 'vacation', ko: '휴가', alt: ['holiday'], ex: 'I am on vacation next week.', exKo: '저는 다음 주에 휴가예요.' },
    ],
    sentences: [
      { en: 'I have a meeting at two.', ko: '저는 두 시에 회의가 있어요.' },
      { en: 'Can we talk after lunch?', ko: '점심 먹고 얘기할 수 있을까요?' },
      { en: 'I will send the report today.', ko: '오늘 보고서를 보낼게요.' },
      { en: 'The deadline is next Monday.', ko: '마감은 다음 주 월요일이에요.' },
      { en: 'Let me check my schedule.', ko: '제 일정을 확인해 볼게요.' },
      { en: 'Thank you for your help.', ko: '도와줘서 고마워요.' },
    ],
  },
  {
    id: 'health', title: '몸과 건강', mark: '💊', level: 'A2',
    words: [
      { en: 'sick', ko: '아픈', alt: ['ill'], ex: 'I feel sick today.', exKo: '오늘 몸이 안 좋아요.' },
      { en: 'headache', ko: '두통', ex: 'I have a headache.', exKo: '머리가 아파요.' },
      { en: 'fever', ko: '열', ex: 'He has a high fever.', exKo: '그는 열이 많이 나요.' },
      { en: 'hospital', ko: '병원', ex: 'She is in the hospital.', exKo: '그녀는 병원에 입원해 있어요.' },
      { en: 'medicine', ko: '약', ex: 'Take this medicine after meals.', exKo: '이 약은 식후에 드세요.' },
      { en: 'tired', ko: '피곤한', ex: 'I am so tired.', exKo: '너무 피곤해요.' },
      { en: 'exercise', ko: '운동하다, 운동', ex: 'I exercise every morning.', exKo: '저는 매일 아침 운동해요.' },
      { en: 'rest', ko: '쉬다, 휴식', ex: 'You need some rest.', exKo: '좀 쉬어야 해요.' },
    ],
    sentences: [
      { en: 'I have a terrible headache.', ko: '머리가 너무 아파요.' },
      { en: 'I think I have a cold.', ko: '감기에 걸린 것 같아요.' },
      { en: 'Where is the nearest pharmacy?', ko: '가장 가까운 약국이 어디예요?' },
      { en: 'You should get some rest.', ko: '좀 쉬는 게 좋겠어요.' },
      { en: 'I go to the gym three times a week.', ko: '저는 일주일에 세 번 헬스장에 가요.' },
      { en: 'I feel much better now.', ko: '이제 훨씬 나아졌어요.' },
    ],
  },
  {
    id: 'feel', title: '감정과 날씨', mark: '🌦️', level: 'A2',
    words: [
      { en: 'happy', ko: '행복한, 기쁜', ex: 'I am happy to see you.', exKo: '만나서 기뻐요.' },
      { en: 'sad', ko: '슬픈', ex: 'The movie was sad.', exKo: '그 영화는 슬펐어요.' },
      { en: 'angry', ko: '화난', ex: 'Are you angry with me?', exKo: '저한테 화났어요?' },
      { en: 'worried', ko: '걱정하는', ex: 'I am worried about the test.', exKo: '시험이 걱정돼요.' },
      { en: 'weather', ko: '날씨', ex: 'How is the weather today?', exKo: '오늘 날씨 어때요?' },
      { en: 'rain', ko: '비, 비가 오다', ex: 'It will rain tomorrow.', exKo: '내일 비가 올 거예요.' },
      { en: 'sunny', ko: '화창한', ex: 'It is sunny and warm.', exKo: '화창하고 따뜻해요.' },
      { en: 'cold', ko: '추운, 차가운', ex: 'It is cold outside.', exKo: '밖이 추워요.' },
    ],
    sentences: [
      { en: 'How is the weather today?', ko: '오늘 날씨 어때요?' },
      { en: 'It is raining outside.', ko: '밖에 비가 와요.' },
      { en: 'Take an umbrella with you.', ko: '우산 챙겨 가세요.' },
      { en: 'I am so happy for you.', ko: '정말 잘됐네요.' },
      { en: 'Don\'t worry about it.', ko: '그건 걱정하지 마세요.' },
      { en: 'I feel a little nervous.', ko: '조금 긴장돼요.' },
    ],
  },
];

export const UNITS: Unit[] = [...BASE, ...MORE, ...UPPER];

/** 단어 고유 id */
export const wordId = (unitId: string, en: string) => `${unitId}:${en}`;

export interface WordRef extends Word { id: string; unitId: string }

/** 단원 단어와 주제별 단어장을 합친 전부 */
const ALL: WordRef[] = [...UNITS, ...DECKS].flatMap((u) => u.words.map((w) => ({ ...w, id: wordId(u.id, w.en), unitId: u.id })));
const BY_ID = new Map(ALL.map((w) => [w.id, w]));
export const allWords = (): WordRef[] => ALL;
export const wordById = (id: string): WordRef | undefined => BY_ID.get(id);
export const deckById = (id: string): Deck | undefined => DECKS.find((d) => d.id === id);
export const unitById = (id: string): Unit | undefined => UNITS.find((u) => u.id === id);
