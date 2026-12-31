// 상황 미션 10개 (잘살자가 직접 쓴 것). 할 말을 골라 자유롭게 말하면 상대가 거기에 맞춰 답한다
//  @장면|상대 말|해석        뒤에 ! 가 붙은 장면은 끝
//  > 할 말|모범 영어|알아듣는 말|다음 장면    알아듣는 말: + 로 나눈 묶음마다 / 중 하나가 들어 있으면 통한다
import type { Unit } from './content';
import type { Voice } from './stories';

export interface Way { intent: string; model: string; keys: string[][]; to: string }
export interface Node { id: string; en: string; ko: string; ways: Way[]; end: boolean }
export interface Mission { id: string; level: Unit['level']; title: string; goal: string; who: string; voice: Voice; nodes: Node[] }

const RAW = `
# A1|카페에서 주문하기|내 입맛대로 음료를 시켜요|직원|f
@a|Hi there! What can I get for you?|안녕하세요! 뭐 드릴까요?
> 아이스 라테 주문하기|Can I get an iced latte, please?|latte|b
> 뭐가 맛있는지 묻기|What do you recommend?|recommend/suggest/popular/best/good|a2
@a2|Our vanilla latte is very popular. Would you like one?|바닐라 라테가 인기예요. 한 잔 드릴까요?
> 그걸로 달라고 하기|Yes, I'll have that, please.|yes/yeah/sure/okay/ok/have/take/sounds/please|b
> 커피 말고 다른 걸 묻기|Do you have anything without coffee?|without/tea/juice/not+coffee/tea/juice/else/caffeine|a3
@a3|Sure. We have green tea and fresh orange juice.|그럼요. 녹차와 생오렌지주스가 있어요.
> 녹차 주문하기|Green tea, please.|tea|b
> 오렌지주스 주문하기|I'll have an orange juice.|juice/orange|b
@b|Great. What size would you like?|좋아요. 어떤 크기로 드릴까요?
> 작은 걸로 달라고 하기|A small one, please.|small/smallest/little|c
> 큰 걸로 달라고 하기|Large, please.|large/big/biggest|c
@c|Is that for here or to go?|드시고 가세요, 가져가세요?
> 먹고 간다고 하기|For here, please.|here/stay/inside/in|d
> 가져간다고 하기|To go, please.|go/out/away/take|d
@d|That's five dollars. How would you like to pay?|오 달러예요. 어떻게 계산하시겠어요?
> 카드로 내기|I'll pay by card.|card/credit|e
> 현금으로 내기|I'll pay in cash.|cash|e
@e!|Perfect, thank you. Your drink will be ready in a minute.|좋아요, 감사합니다. 음료 금방 나와요.

# A1|길 물어보기|지하철역까지 가는 길을 알아내요|지나가던 사람|m
@a|Hi, you look a little lost. Are you okay?|안녕하세요, 길을 잃으신 것 같은데 괜찮으세요?
> 지하철역이 어딘지 묻기|Where is the subway station?|subway/station/metro/train|b
> 도와 달라고 하기|Can you help me, please?|help/lost|a2
@a2|Of course. Where do you want to go?|그럼요. 어디 가시려고요?
> 지하철역에 간다고 하기|I want to go to the subway station.|subway/station/metro/train|b
@b|Go straight for two blocks, and turn left at the bank.|두 블록 쭉 가서 은행에서 왼쪽으로 도세요.
> 얼마나 걸리는지 묻기|How long does it take?|long/far/minutes/time|c
> 다시 말해 달라고 하기|Sorry, could you say that again?|again/repeat/pardon/slowly/slower|b2
@b2|No problem. Two blocks straight, then left at the bank.|괜찮아요. 두 블록 직진, 그다음 은행에서 왼쪽이요.
> 얼마나 걸리는지 묻기|How long does it take to walk?|long/far/minutes/time|c
> 알았다고 고마워하기|I got it. Thank you!|thank/thanks/got|d
@c|About five minutes on foot. It's very close.|걸어서 오 분쯤이요. 아주 가까워요.
> 고마워하기|Thank you so much for your help.|thank/thanks/appreciate|d
@d!|You're welcome. Have a great day!|천만에요. 좋은 하루 보내세요!

# A2|호텔 체크인|방을 받고 필요한 걸 부탁해요|호텔 직원|e
@a|Good evening. Welcome to the Grand Hotel. How may I help you?|안녕하세요. 그랜드 호텔입니다. 무엇을 도와드릴까요?
> 예약했다고 말하기|I have a reservation.|reservation/booked/booking/reserved|b
> 빈방이 있는지 묻기|Do you have any rooms available tonight?|room/rooms/available/vacancy|a2
@a2|Yes, we have one double room left. It's a hundred and twenty dollars.|네, 더블룸 하나 남았어요. 백이십 달러예요.
> 그 방으로 하겠다고 하기|That sounds good. I'll take it.|take/good/okay/ok/yes/fine/great|b
> 조식이 포함인지 묻기|Is breakfast included?|breakfast/included|a3
@a3|Yes, breakfast is included. Would you like the room?|네, 조식 포함이에요. 그 방으로 하시겠어요?
> 좋다고 하기|Yes, please. I'll take it.|yes/yeah/sure/take/please/okay/ok|b
@b|Wonderful. May I see your passport, please?|좋습니다. 여권 좀 보여 주시겠어요?
> 여권 건네기|Sure, here you are.|here/sure/yes/course/okay/ok|c
@c|Thank you. Your room is on the fifth floor. Is there anything else you need?|감사합니다. 방은 오 층이에요. 더 필요한 게 있으세요?
> 와이파이 비밀번호 묻기|What's the Wi-Fi password?|wi-fi/wifi/internet/password|d1
> 수건을 더 달라고 하기|Could I have some extra towels?|towel/towels|d2
> 체크아웃 시간 묻기|What time is checkout?|checkout/check/leave+time/when/checkout|d3
@d1!|It's written on your key card. Enjoy your stay.|키 카드에 적혀 있어요. 편히 쉬세요.
@d2!|Of course. I'll send some up right away. Enjoy your stay.|그럼요. 바로 올려 보낼게요. 편히 쉬세요.
@d3!|Checkout is at eleven. Enjoy your stay.|체크아웃은 열한 시예요. 편히 쉬세요.

# A2|병원에서 증상 말하기|어디가 언제부터 아픈지 설명해요|의사|g
@a|Hello, please have a seat. What seems to be the problem?|안녕하세요, 앉으세요. 어디가 불편하세요?
> 머리가 아프다고 하기|I have a bad headache.|headache/head|b
> 목이 아프다고 하기|I have a sore throat.|throat|b
> 배가 아프다고 하기|My stomach hurts.|stomach/stomachache/belly|b
@b|I'm sorry to hear that. When did it start?|저런. 언제부터 그러셨어요?
> 어제부터라고 하기|It started yesterday.|yesterday/last|c
> 사흘 됐다고 하기|It started three days ago.|three/days/3|c
@c|Do you have a fever as well?|열도 있으세요?
> 조금 있다고 하기|Yes, I have a slight fever.|yes/yeah/little/slight/fever/bit|d
> 없다고 하기|No, I don't think so.|no/not/don't|d
@d|Are you allergic to any medicine?|약 알레르기가 있으세요?
> 없다고 하기|No, I'm not allergic to anything.|no/not/none/nothing|e
> 페니실린에 있다고 하기|Yes, I'm allergic to penicillin.|penicillin/yes|e2
@e|All right. Take this twice a day after meals.|알겠습니다. 이 약을 하루 두 번 식후에 드세요.
> 며칠 먹어야 하는지 묻기|How many days should I take it?|days/long/many|f
> 운동해도 되는지 묻기|Can I still exercise?|exercise/work out/gym/run/sports|f2
@e2|Thank you for telling me. I'll give you something different. Take it twice a day.|말해 주셔서 고마워요. 다른 약을 드릴게요. 하루 두 번 드세요.
> 며칠 먹어야 하는지 묻기|How many days should I take it?|days/long/many|f
@f!|Five days. If it doesn't get better, please come back.|닷새요. 나아지지 않으면 다시 오세요.
@f2!|Take it easy for a few days first. Come back if it doesn't get better.|먼저 며칠은 쉬세요. 나아지지 않으면 다시 오세요.

# A2|옷 환불하기|안 맞는 옷을 바꾸거나 돌려줘요|매장 직원|f
@a|Hi, can I help you with anything?|안녕하세요, 도와드릴까요?
> 환불하고 싶다고 하기|I'd like to return this shirt.|return/refund/money|b
> 다른 크기로 바꾸고 싶다고 하기|Can I exchange this for a bigger size?|exchange/change/bigger/smaller/size|c
@b|Sure. Is there something wrong with it?|그럼요. 무슨 문제가 있나요?
> 너무 작다고 하기|It's too small for me.|small/tight/fit/big|b2
> 구멍이 났다고 하기|There's a hole in it.|hole/broken/damaged/torn|b3
@b2|I see. Would you like a bigger size instead?|그렇군요. 대신 더 큰 걸로 드릴까요?
> 아니요, 환불해 달라고 하기|No, I'd just like a refund.|refund/money/no|d
> 좋다고 하기|Yes, a bigger one would be great.|yes/yeah/sure/great/bigger/please|e
@b3|Oh, I'm so sorry about that. Do you have the receipt?|아, 정말 죄송합니다. 영수증 있으세요?
> 있다고 하기|Yes, here it is.|yes/here/have/sure|f
> 잃어버렸다고 하기|I'm afraid I lost it.|lost/don't/no/can't/forgot|g
@c|No problem. What size do you need?|네. 어떤 크기가 필요하세요?
> 큰 사이즈라고 하기|I need a large, please.|large/bigger/big|e
> 중간 사이즈라고 하기|A medium, please.|medium|e
@d|All right. Do you have the receipt?|알겠습니다. 영수증 있으세요?
> 있다고 하기|Yes, here it is.|yes/here/have/sure|f
> 잃어버렸다고 하기|I'm afraid I lost it.|lost/don't/no/can't/forgot|g
@e!|Here you go. I hope this one fits better!|여기 있어요. 이건 잘 맞으면 좋겠네요!
@f!|Thank you. The refund will be on your card in three days.|감사합니다. 사흘 안에 카드로 환불돼요.
@g!|That's okay. I can find it with your card number.|괜찮아요. 카드 번호로 찾을 수 있어요.

# A2|친구와 약속 잡기|시간과 장소를 맞춰요|친구|m
@a|Hey! It's been a while. Are you free this weekend?|야! 오랜만이다. 이번 주말에 시간 돼?
> 토요일에 된다고 하기|Yes, I'm free on Saturday.|saturday/yes/yeah/free|b
> 이번 주말은 바쁘다고 하기|Sorry, I'm busy this weekend.|busy/sorry/can't/plans|a2
@a2|No worries. How about next Friday night?|괜찮아. 다음 주 금요일 밤은 어때?
> 좋다고 하기|Next Friday works for me.|works/good/great/friday/sounds/perfect/yes/okay/ok|b
> 몇 시인지 묻기|What time on Friday?|time/when|b2
@b|Awesome! What do you want to do?|좋아! 뭐 하고 싶어?
> 영화 보자고 하기|Let's watch a movie.|movie/film/cinema|c
> 저녁 먹자고 하기|Let's have dinner together.|dinner/eat/food/restaurant/lunch|c2
@b2|How about seven? What do you want to do?|일곱 시 어때? 뭐 하고 싶어?
> 영화 보자고 하기|Let's watch a movie.|movie/film/cinema|c
> 저녁 먹자고 하기|Let's have dinner together.|dinner/eat/food/restaurant|c2
@c|Good idea. Where should we meet?|좋은 생각이야. 어디서 만날까?
> 영화관 앞에서 보자고 하기|Let's meet in front of the theater.|front/theater/cinema/station|d
> 내가 데리러 간다고 하기|I can pick you up.|pick/drive/car|d2
@c2|I'm always up for food. Any place in mind?|먹는 거라면 언제든 좋지. 생각해 둔 데 있어?
> 새로 생긴 이탈리아 식당 가자고 하기|There's a new Italian place near my office.|italian/new/place/restaurant/near|d
> 네가 고르라고 하기|You choose this time.|you/choose/pick/decide/anywhere/up|d3
@d!|Perfect. See you there. I can't wait!|완벽해. 거기서 보자. 기대된다!
@d2!|You're the best. See you then!|네가 최고야. 그때 봐!
@d3!|Okay, I know a great noodle place. I'll text you the address.|좋아, 끝내주는 국숫집을 알아. 주소 문자로 보낼게.

# B1|비행기를 놓쳤을 때|다음 비행기와 짐 문제를 풀어요|항공사 직원|e
@a|Next, please. How can I help you?|다음 분이요. 무엇을 도와드릴까요?
> 비행기를 놓쳤다고 하기|I missed my flight to Chicago.|missed/miss|b
> 환승이 늦어졌다고 하기|My first flight was delayed, so I missed my connection.|delayed/late/connection|b2
@b|I'm sorry to hear that. The next flight is tomorrow morning. Would that work?|저런. 다음 비행기는 내일 아침이에요. 괜찮으세요?
> 더 빠른 게 있는지 묻기|Is there anything earlier than that?|earlier/today/tonight/sooner/anything|c
> 괜찮다고 하기|Yes, that works for me.|yes/works/fine/okay/ok/good|d
@b2|I see. That was our fault, so we'll put you on the next flight for free.|그렇군요. 저희 잘못이니 다음 비행기로 무료로 바꿔 드릴게요.
> 다음 비행기가 언제인지 묻기|When is the next flight?|when/time/next|c
> 호텔을 제공하는지 묻기|Will you cover a hotel for the night?|hotel/stay/night|h
@c|There's one at nine tonight, but it has only a middle seat.|오늘 밤 아홉 시에 있는데 가운데 자리만 남았어요.
> 그 비행기를 타겠다고 하기|That's fine. I'll take it.|take/fine/okay/ok/yes/good|d
> 내일 창가 자리를 달라고 하기|I'd rather have a window seat tomorrow.|window/tomorrow/rather|d
@d|All set. Do you have any other questions?|다 됐습니다. 다른 질문 있으세요?
> 짐은 어떻게 되는지 묻기|What about my bags?|bag/bags/luggage/baggage/suitcase|e
> 추가 요금이 있는지 묻기|Do I have to pay extra?|pay/extra/fee/charge/cost/much|f
@h!|Yes, we will. Here is a voucher for a hotel near the airport.|네, 그럼요. 공항 근처 호텔 이용권이에요.
@e!|They'll be moved to your new flight. You don't have to do anything.|새 비행기로 옮겨 드려요. 따로 하실 일은 없어요.
@f!|Not this time. Here is your new boarding pass.|이번엔 없어요. 새 탑승권 여기 있습니다.

# B1|면접 보기|경력과 강점을 말해요|면접관|g
@a|Thanks for coming in. Could you tell me a little about yourself?|와 주셔서 감사합니다. 자기소개 좀 해 주시겠어요?
> 오 년째 마케팅 일을 한다고 하기|I've been working in marketing for five years.|marketing/years/working/work|b
> 최근에 졸업했다고 하기|I recently graduated from college.|graduated/graduate/college/university|b2
@b|Impressive. What are you most proud of?|인상적이네요. 가장 자랑스러운 일은 뭔가요?
> 큰 프로젝트를 이끌었다고 하기|I led a project that doubled our sales.|led/lead/project/sales/doubled/team|c
> 신입을 가르쳤다고 하기|I trained ten new team members.|trained/taught/train/teach/members|c
@b2|Congratulations. What did you study?|축하합니다. 무엇을 전공했나요?
> 경영학이라고 하기|I studied business.|business/studied/major/majored|c
> 디자인이라고 하기|I majored in design.|design|c
@c|And what would you say is your weakness?|그럼 단점은 뭐라고 생각하세요?
> 거절을 잘 못한다고 하기|I'm not good at saying no, but I'm working on it.|no/say/saying/good|d
> 완벽하려다 오래 걸린다고 하기|I sometimes spend too much time on details.|details/time/detail/perfect/perfectionist|d
@d|That's honest. Do you have any questions for me?|솔직하시네요. 저에게 궁금한 점 있으세요?
> 팀에 대해 묻기|What is the team like?|team/people/work|e
> 언제 결과를 아는지 묻기|When will I hear from you?|when/hear/result/know|f
@e!|Small but close. I think you would fit in well.|작지만 가까운 팀이에요. 잘 어울리실 것 같아요.
@f!|By the end of this week. It was a pleasure to meet you.|이번 주 안으로요. 만나서 반가웠습니다.

# B1|동료의 부탁 거절하기|기분 상하지 않게 거절해요|동료|m
@a|Hey, do you have a second? I need a huge favor.|저기, 잠깐 시간 돼요? 큰 부탁이 있어요.
> 무슨 일인지 묻기|Sure, what's up?|what/sure/up/yes/yeah/happened|b
> 지금은 바쁘다고 하기|I'm in the middle of something right now.|middle/busy/something/now/later|a2
@a2|Oh, it'll only take a minute, I promise.|아, 진짜 일 분이면 돼요.
> 들어 보겠다고 하기|Okay, tell me what it is.|okay/ok/tell/what/sure|b
> 삼십 분 뒤에 오라고 하기|Could you come back in thirty minutes?|back/thirty/later/minutes|z1
@b|Could you finish my report today? I have to leave early.|오늘 제 보고서 좀 끝내 줄 수 있어요? 일찍 가야 해서요.
> 미안하지만 안 된다고 하기|I'm sorry, but I can't today.|sorry/can't/cannot/afraid|c
> 이유를 묻기|Is everything okay?|okay/why/happened/wrong|b2
@b2|My son is sick, and I have to pick him up.|아들이 아파서 데리러 가야 해요.
> 걱정해 주기|Oh no, I hope he feels better soon.|hope/better/sorry/oh|c2
> 일부만 도와주겠다고 하기|I can do half of it for you.|half/part/some/help|z2
@c|Come on, it's not that hard. Please?|에이, 그렇게 안 어려워요. 제발요?
> 내 마감도 오늘이라고 하기|I have my own deadline today.|deadline/own/due/my|z3
> 내일은 도울 수 있다고 하기|I can help you tomorrow.|tomorrow/help|z4
@c2|Thank you. So, could you help me with the report?|고마워요. 그럼 보고서 좀 도와줄래요?
> 일부만 돕겠다고 하기|I can do half of it.|half/part/some|z2
> 팀장에게 말해 보라고 하기|You should talk to the manager.|manager/boss/talk/ask|z5
@z1!|Fair enough. I'll come back then.|알겠어요. 그때 다시 올게요.
@z2!|Really? You're a lifesaver. I owe you one.|정말요? 살았어요. 신세 졌네요.
@z3!|Oh, I didn't know that. Sorry for pushing.|아, 몰랐어요. 졸라서 미안해요.
@z4!|That would be great. Thank you.|그럼 정말 좋죠. 고마워요.
@z5!|You're right. I'll talk to her right now.|맞아요. 지금 바로 말씀드릴게요.

# B2|집주인과 수리 문제 풀기|고장을 알리고 약속을 받아 내요|집주인|n
@a|Hello? This is Mrs. Carter speaking.|여보세요? 카터입니다.
> 보일러가 고장 났다고 하기|Hi, this is your tenant. The heater isn't working.|heater/heating/heat/boiler/working/broken|b
> 물이 샌다고 하기|Hi, there's a leak in my bathroom.|leak/leaking/water|b
@b|Oh dear. How long has it been like that?|저런. 언제부터 그랬어요?
> 이틀 됐다고 하기|It's been two days.|two/days/2/yesterday|c
> 방금 알았다고 하기|I just noticed it this morning.|just/morning/noticed/today|c
@c|I can send someone next Monday.|다음 월요일에 사람을 보낼 수 있어요.
> 더 빨리 해 달라고 하기|I was hoping it could be fixed sooner.|sooner/earlier/today/tomorrow/hoping/faster/urgent|d
> 그때까지 어떻게 하냐고 묻기|What am I supposed to do until then?|until/what/do/then|d2
@d|It's a busy time of year. I'm not sure I can find anyone.|지금이 바쁜 철이라 사람을 구할 수 있을지 모르겠네요.
> 직접 부르고 비용을 청구하겠다고 하기|What if I call someone and send you the bill?|bill/call/pay/send/myself|e
> 계약서에 적혀 있다고 하기|According to the lease, repairs should be done within three days.|lease/contract/according/days/agreement|f
@d2|I could bring you a small heater and some towels tonight.|오늘 밤에 작은 난로와 수건을 가져다줄 수 있어요.
> 고맙다고 하기|That would help a lot. Thank you.|thank/thanks/help/great/good|g
> 그래도 빨리 고쳐 달라고 하기|I appreciate that, but it still needs to be fixed soon.|fixed/fix/soon/still/but|d
@e!|That works for me. Just keep the receipt.|그게 좋겠네요. 영수증만 잘 챙겨 두세요.
@f!|You're right. I'll have someone there by tomorrow.|맞아요. 내일까지 사람을 보낼게요.
@g!|Of course. I'll be there around seven.|그럼요. 일곱 시쯤 갈게요.`;

export const MISSIONS: Mission[] = RAW.trim().split(/\n(?=# )/).map((b, i) => {
  const [h, ...ls] = b.split('\n').filter((l) => l.trim());
  const [level, title, goal, who, voice] = h.slice(2).split('|');
  const nodes: Node[] = [];
  for (const l of ls) {
    if (l[0] === '@') {
      const [id, en, ko] = l.slice(1).split('|');
      nodes.push({ id: id.replace('!', ''), en, ko, ways: [], end: id.endsWith('!') });
    } else {
      const [intent, model, keys, to] = l.slice(2).split('|');
      nodes[nodes.length - 1].ways.push({ intent, model, keys: keys.split('+').map((g) => g.split('/')), to });
    }
  }
  return { id: `ms${String(i + 1).padStart(2, '0')}`, level: level as Unit['level'], title, goal, who, voice: voice as Voice, nodes };
});
export const missionById = (id: string) => MISSIONS.find((m) => m.id === id);
export const nodeOf = (m: Mission, id: string) => m.nodes.find((n) => n.id === id)!;
