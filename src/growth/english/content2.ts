// 영어 레슨 내용 둘째 묶음 (13~24단원)과 모든 단원의 표현 설명, 대화. 한 줄에 하나씩, 칸은 | 로 나눈다
import type { Sentence, Talk, Tip, Unit, Word } from './content';

const words = (t: string): Word[] => t.trim().split('\n').map((l) => {
  const [en, ko, ex, exKo, alt] = l.trim().split('|');
  return { en, ko, ex, exKo, ...(alt ? { alt: alt.split(',') } : {}) };
});
const sents = (t: string): Sentence[] => t.trim().split('\n').map((l) => { const [en, ko] = l.trim().split('|'); return { en, ko }; });
const unit = (id: string, title: string, mark: string, level: Unit['level'], w: string, s: string): Unit => ({ id, title, mark, level, words: words(w), sentences: sents(s) });

export const MORE: Unit[] = [
  unit('phone', '전화와 약속', '📞', 'A2', `
call|전화하다, 전화|I will call you back.|다시 전화할게요.
message|메시지|Can I leave a message?|메시지를 남겨도 될까요?
number|번호, 숫자|What is your phone number?|전화번호가 뭐예요?
appointment|예약, 약속 (병원, 상담)|I have an appointment at three.|세 시에 예약이 있어요.
available|시간이 되는, 이용할 수 있는|Are you available on Friday?|금요일에 시간 돼요?
cancel|취소하다|I need to cancel my appointment.|예약을 취소해야 해요.
change|바꾸다|Can we change the time?|시간을 바꿀 수 있을까요?
wait|기다리다|Please wait a moment.|잠시만 기다려 주세요.`, `
May I speak to Mr. Lee?|이 선생님과 통화할 수 있을까요?
Who is calling, please?|누구세요? (전화에서)
Can I leave a message?|메시지를 남겨도 될까요?
I will call you back later.|나중에 다시 전화할게요.
Are you available on Friday afternoon?|금요일 오후에 시간 돼요?
Can we move it to next week?|다음 주로 옮길 수 있을까요?`),
  unit('home', '집과 집안일', '🧹', 'A2', `
kitchen|부엌|She is in the kitchen.|그녀는 부엌에 있어요.
bathroom|화장실, 욕실|Where is the bathroom?|화장실이 어디예요?
clean|청소하다, 깨끗한|I clean my room on Sundays.|저는 일요일마다 방을 청소해요.
laundry|빨래|I have to do the laundry.|빨래를 해야 해요.
dishes|설거지할 그릇|I will do the dishes.|제가 설거지할게요.
trash|쓰레기|Can you take out the trash?|쓰레기 좀 버려 줄래요?|garbage
neighbor|이웃|My neighbor is friendly.|제 이웃은 친절해요.
rent|집세, 빌리다|The rent is too high.|집세가 너무 비싸요.`, `
I have to do the laundry today.|저는 오늘 빨래를 해야 해요.
Can you take out the trash?|쓰레기 좀 버려 줄래요?
I will do the dishes tonight.|오늘 밤에는 제가 설거지할게요.
Our apartment is on the fifth floor.|우리 아파트는 오 층이에요.
The kitchen is small but clean.|부엌은 작지만 깨끗해요.
We are moving next month.|우리는 다음 달에 이사해요.`),
  unit('hobby', '취미와 여가', '🎸', 'A2', `
hobby|취미|My hobby is taking pictures.|제 취미는 사진 찍기예요.
music|음악|I listen to music on the bus.|저는 버스에서 음악을 들어요.
movie|영화|Let's watch a movie tonight.|오늘 밤에 영화 봐요.|film
read|읽다|I read before bed.|저는 자기 전에 책을 읽어요.
swim|수영하다|I learned to swim last year.|저는 작년에 수영을 배웠어요.
hike|등산하다|We hike on weekends.|우리는 주말에 등산해요.
favorite|가장 좋아하는|What is your favorite song?|가장 좋아하는 노래가 뭐예요?
relax|편히 쉬다|I just want to relax at home.|저는 그냥 집에서 쉬고 싶어요.`, `
What do you do in your free time?|한가할 때 뭐 해요?
I like listening to music.|저는 음악 듣는 걸 좋아해요.
What kind of movies do you like?|어떤 영화를 좋아해요?
I am learning to play the guitar.|저는 기타를 배우고 있어요.
I go hiking once a month.|저는 한 달에 한 번 등산을 가요.
I am not very good at swimming.|저는 수영을 별로 잘하지 못해요.`),
  unit('plan', '친구와 계획', '📅', 'A2', `
plan|계획, 계획하다|Do you have any plans tonight?|오늘 밤에 계획 있어요?
invite|초대하다|Thank you for inviting me.|초대해 줘서 고마워요.
join|함께하다|Do you want to join us?|우리랑 같이할래요?
maybe|아마, 어쩌면|Maybe next time.|다음에 해요.
together|함께, 같이|Let's go together.|같이 가요.
bring|가져오다|Can I bring a friend?|친구를 데려가도 돼요?
birthday|생일|Happy birthday to you!|생일 축하해요!
gift|선물|This gift is for you.|이 선물은 당신 거예요.|present`, `
Do you have any plans this weekend?|이번 주말에 계획 있어요?
Do you want to have dinner with us?|우리랑 같이 저녁 먹을래요?
That sounds like fun.|재미있겠네요.
I would love to, but I am busy.|그러고 싶은데 바빠요.
How about Saturday at six?|토요일 여섯 시 어때요?
Should I bring anything?|제가 뭐 좀 가져갈까요?`),
  unit('past', '지난 일 이야기', '📷', 'A2', `
visit|방문하다|I visited my parents last week.|지난주에 부모님 댁에 갔어요.
stay|머물다|We stayed at a small hotel.|우리는 작은 호텔에 묵었어요.
leave|떠나다, 두고 오다|I left my phone at home.|휴대폰을 집에 두고 왔어요.
forget|잊다|I forgot his name.|그 사람 이름을 잊었어요.
lose|잃어버리다|I lost my umbrella.|우산을 잃어버렸어요.
find|찾다|I found my keys.|열쇠를 찾았어요.
ago|~ 전에|I moved here two years ago.|저는 이 년 전에 여기로 이사 왔어요.
already|이미, 벌써|I already ate lunch.|저는 벌써 점심을 먹었어요.`, `
What did you do last weekend?|지난 주말에 뭐 했어요?
I went to Jeju with my family.|가족과 제주에 갔어요.
I left my wallet on the bus.|버스에 지갑을 두고 내렸어요.
Have you ever been to London?|런던에 가 본 적 있어요?
I met him three years ago.|저는 그를 삼 년 전에 만났어요.
I have already seen that movie.|저는 그 영화를 벌써 봤어요.`),
  unit('cook', '요리와 장보기', '🍳', 'A2', `
recipe|요리법|Can you share the recipe?|요리법 좀 알려 줄래요?
vegetable|채소|Eat more vegetables.|채소를 더 드세요.
meat|고기|I do not eat meat.|저는 고기를 안 먹어요.
salt|소금|It needs a little salt.|소금이 조금 필요해요.
cut|자르다|Cut the onion into small pieces.|양파를 작게 자르세요.
boil|끓이다|Boil the water first.|먼저 물을 끓이세요.
fresh|신선한|The fish is very fresh.|생선이 아주 신선해요.
enough|충분한, 충분히|We have enough food.|음식은 충분해요.`, `
We need some eggs and milk.|달걀이랑 우유가 좀 필요해요.
How do you make this soup?|이 국은 어떻게 만들어요?
Cut the vegetables into small pieces.|채소를 작게 자르세요.
Boil the noodles for five minutes.|면을 오 분 동안 끓이세요.
It needs a little more salt.|소금이 조금 더 필요해요.
Do you have any food allergies?|음식 알레르기가 있어요?`),
  unit('problem', '문제가 생겼을 때', '🛠️', 'B1', `
problem|문제|There is a problem with my order.|제 주문에 문제가 있어요.
broken|고장 난, 부서진|The air conditioner is broken.|에어컨이 고장 났어요.
fix|고치다|Can you fix it today?|오늘 고칠 수 있어요?|repair
refund|환불|I would like a refund.|환불받고 싶어요.
exchange|교환하다, 교환|Can I exchange this?|이거 교환할 수 있어요?
missing|없어진, 빠진|One item is missing.|하나가 빠졌어요.
mistake|실수|I made a mistake.|제가 실수했어요.
manager|관리자, 매니저|Can I speak to the manager?|매니저와 얘기할 수 있을까요?`, `
There is something wrong with my room.|제 방에 문제가 있어요.
The air conditioner is not working.|에어컨이 안 돼요.
I would like to get a refund.|환불받고 싶어요.
This is not what I ordered.|이건 제가 주문한 게 아니에요.
Could you send someone to fix it?|고칠 사람을 보내 주시겠어요?
I am sorry for the trouble.|불편을 드려 죄송해요.`),
  unit('bank', '은행과 우체국', '🏦', 'B1', `
account|계좌|I want to open an account.|계좌를 만들고 싶어요.
money|돈|I need to send some money.|돈을 좀 보내야 해요.
save|저축하다, 아끼다|I am saving money for a trip.|여행 가려고 돈을 모으고 있어요.
spend|쓰다 (돈, 시간)|I spend too much on coffee.|커피에 돈을 너무 많이 써요.
borrow|빌리다|Can I borrow your pen?|펜 좀 빌릴 수 있을까요?
package|소포, 택배|I want to send this package.|이 소포를 보내고 싶어요.|parcel
address|주소|Please write the address here.|여기에 주소를 써 주세요.
sign|서명하다|Please sign here.|여기에 서명해 주세요.`, `
I would like to open an account.|계좌를 만들고 싶어요.
How long does it take to arrive?|도착하는 데 얼마나 걸려요?
I want to send this to Canada.|이걸 캐나다로 보내고 싶어요.
Please fill out this form.|이 양식을 작성해 주세요.
I am trying to spend less money.|저는 돈을 덜 쓰려고 하고 있어요.
Is there a fee for that?|그거 수수료가 있어요?`),
  unit('flight', '공항과 비행기', '🛫', 'B1', `
flight|항공편, 비행|My flight was delayed.|제 비행기가 늦어졌어요.
gate|탑승구|Which gate should I go to?|몇 번 탑승구로 가야 해요?
boarding pass|탑승권|Show me your boarding pass.|탑승권을 보여 주세요.
seat|좌석, 자리|Is this seat taken?|이 자리 주인 있어요?
aisle|통로|An aisle seat, please.|통로 자리로 주세요.
delay|지연, 늦추다|There is a two-hour delay.|두 시간 지연이에요.
customs|세관|We went through customs quickly.|세관을 금방 통과했어요.
arrive|도착하다|We arrive at nine.|우리는 아홉 시에 도착해요.`, `
Would you like a window or an aisle seat?|창가와 통로 자리 중에 뭐가 좋으세요?
How many bags are you checking?|부치실 가방이 몇 개예요?
My flight has been delayed.|제 비행기가 지연됐어요.
What is the purpose of your visit?|방문 목적이 뭐예요?
I will be staying for five days.|닷새 동안 머물 거예요.
My luggage did not arrive.|제 짐이 안 왔어요.`),
  unit('job', '면접과 자기소개', '🤝', 'B1', `
interview|면접|I have a job interview tomorrow.|내일 취업 면접이 있어요.
experience|경험, 경력|I have five years of experience.|경력이 오 년 있어요.
skill|기술, 능력|What are your best skills?|가장 자신 있는 능력이 뭐예요?
team|팀|I like working in a team.|저는 팀으로 일하는 걸 좋아해요.
company|회사|She works for a big company.|그녀는 큰 회사에서 일해요.
salary|월급, 연봉|The salary is good.|연봉이 좋아요.
improve|나아지다, 개선하다|I want to improve my English.|영어 실력을 키우고 싶어요.
responsible|책임이 있는|I am responsible for sales.|저는 영업을 맡고 있어요.`, `
Could you tell me about yourself?|자기소개를 해 주시겠어요?
I have worked in sales for five years.|저는 오 년 동안 영업 일을 했어요.
I am good at solving problems.|저는 문제 해결을 잘해요.
Why do you want to work here?|왜 여기서 일하고 싶으세요?
I want to improve my skills.|제 실력을 키우고 싶어요.
When can you start working?|언제부터 일할 수 있어요?`),
  unit('tech', '휴대폰과 온라인', '📱', 'B1', `
password|비밀번호|I forgot my password.|비밀번호를 잊어버렸어요.
download|내려받다|Download the app first.|먼저 앱을 내려받으세요.
charge|충전하다, 청구하다|I need to charge my phone.|휴대폰을 충전해야 해요.
battery|배터리|My battery is almost dead.|배터리가 거의 없어요.
delete|지우다|Do not delete this file.|이 파일을 지우지 마세요.
share|공유하다, 나누다|Can you share the link?|링크 좀 공유해 줄래요?
update|업데이트하다|You need to update the app.|앱을 업데이트해야 해요.
online|온라인으로|I bought it online.|온라인으로 샀어요.`, `
What is the Wi-Fi password?|와이파이 비밀번호가 뭐예요?
My phone is about to die.|제 휴대폰이 곧 꺼질 것 같아요.
Can I charge my phone here?|여기서 휴대폰을 충전해도 될까요?
Could you send me the link?|링크 좀 보내 주시겠어요?
The internet is very slow today.|오늘 인터넷이 아주 느려요.
Try turning it off and on again.|껐다가 다시 켜 보세요.`),
  unit('opinion', '의견 말하기', '💬', 'B1', `
think|생각하다|I think it is a good idea.|좋은 생각 같아요.
agree|동의하다|I agree with you.|당신 말에 동의해요.
prefer|더 좋아하다|I prefer tea to coffee.|저는 커피보다 차가 더 좋아요.
reason|이유|There are two reasons.|이유가 두 가지 있어요.
important|중요한|Sleep is important.|잠은 중요해요.
difficult|어려운|English is not that difficult.|영어는 그렇게 어렵지 않아요.|hard
actually|사실은|Actually, I do not like it.|사실은 별로 안 좋아해요.
depend|~에 달려 있다|It depends on the weather.|날씨에 따라 달라요.`, `
What do you think about this idea?|이 아이디어 어떻게 생각해요?
I totally agree with you.|전적으로 동의해요.
I am not sure about that.|그건 잘 모르겠어요.
I prefer staying at home.|저는 집에 있는 게 더 좋아요.
It depends on the price.|가격에 따라 달라요.
Could you explain that again?|다시 한번 설명해 주시겠어요?`),
];

const tip = (title: string, body: string, ...ex: string[]): Tip => ({ title, body, ex: ex.map((x) => { const [en, ko] = x.split('|'); return { en, ko }; }) });
/** 문장 레슨 앞에 보여 주는 표현 설명 */
export const TIPS: Record<string, Tip> = {
  hello: tip('처음과 두 번째는 달라요', "처음 만나면 Nice to meet you, 이미 아는 사이면 Nice to see you라고 해요.", 'Nice to meet you.|처음 뵙겠습니다.', 'Nice to see you again.|또 만나서 반가워요.'),
  family: tip('형제를 말할 때', '영어는 보통 나이를 따지지 않고 brother, sister라고만 해요. 꼭 밝힐 때만 older, younger를 붙여요.', 'I have a younger sister.|저는 여동생이 있어요.', 'My older brother lives here.|제 형은 여기 살아요.'),
  cafe: tip('I want보다 부드럽게', "주문할 때 I want는 조금 세게 들려요. I would like나 Can I have를 쓰면 공손해요.", 'I would like a latte.|라테 주세요.', 'Can I have a small one?|작은 걸로 주시겠어요?'),
  time: tip('시간 앞의 at, on, in', '시각은 at, 요일과 날짜는 on, 달과 해는 in을 써요.', 'See you at three.|세 시에 봐요.', 'See you on Monday.|월요일에 봐요.'),
  day: tip('늘 하는 일은 그냥 현재형', '습관은 I am waking up이 아니라 I wake up이라고 해요.', 'I wake up at six.|저는 여섯 시에 일어나요.', 'She works on Saturdays.|그녀는 토요일마다 일해요.'),
  food: tip("주문은 I'll have", "식당에서 메뉴를 고를 때는 I'll have가 가장 자연스러워요.", "I'll have the pasta.|파스타로 할게요.", 'Can I get more water?|물 더 주시겠어요?'),
  shop: tip("고를 때는 I'll take", "사기로 정했으면 buy보다 I'll take this one이라고 많이 해요.", "I'll take this one.|이걸로 할게요.", "I'm just looking.|그냥 보는 중이에요."),
  way: tip('길 안내는 명령문이 공손해요', '길을 알려 줄 때는 Go, Turn처럼 동사로 시작해도 무례하지 않아요.', 'Turn right at the bank.|은행에서 오른쪽으로 도세요.', 'Take the second exit.|두 번째 출구로 나가세요.'),
  travel: tip('부탁은 Can you, Could you', 'Could you가 Can you보다 한 단계 더 공손해요.', 'Can you help me?|도와줄래요?', 'Could you help me?|도와주시겠어요?'),
  office: tip('by와 until', '마감은 by(~까지 끝내기), 계속되는 건 until(~까지 쭉)이에요.', 'Finish it by Friday.|금요일까지 끝내 주세요.', 'I work until six.|저는 여섯 시까지 일해요.'),
  health: tip('아플 때는 I have', '두통, 열, 감기처럼 이름이 있는 증상은 have를 써요.', 'I have a fever.|열이 있어요.', 'I have a sore throat.|목이 아파요.'),
  feel: tip('날씨의 주어는 it', "날씨를 말할 때는 '날씨가'를 it으로 시작해요.", 'It is cold today.|오늘 추워요.', 'It looks like rain.|비가 올 것 같아요.'),
  phone: tip('전화에서는 This is', '전화로 자기를 밝힐 때는 I am이 아니라 This is를 써요.', 'This is Minji speaking.|저 민지인데요.', 'Is this Mr. Park?|박 선생님이세요?'),
  home: tip('집안일은 do', '빨래, 설거지, 집안일은 모두 do를 써요.', 'I did the dishes.|제가 설거지했어요.', 'Let me do the laundry.|제가 빨래할게요.'),
  hobby: tip('like 뒤에는 -ing', '좋아하는 활동은 like 뒤에 -ing를 붙이면 자연스러워요.', 'I like cooking.|저는 요리를 좋아해요.', 'She enjoys running.|그녀는 달리기를 즐겨요.'),
  plan: tip('부드럽게 거절하기', "바로 No라고 하기보다 I'd love to, but으로 시작하면 부드러워요.", "I'd love to, but I can't.|그러고 싶은데 안 돼요.", 'Maybe another time.|다음에 해요.'),
  past: tip('언제인지 말하면 과거형', 'yesterday, ago처럼 때를 밝히면 과거형을, 경험만 말하면 have를 써요.', 'I went there in May.|저는 오월에 거기 갔어요.', 'I have been there twice.|거기 두 번 가 봤어요.'),
  cook: tip('some과 any', '있는 걸 말하거나 부탁할 때는 some, 묻거나 없다고 할 때는 any를 써요.', 'I need some salt.|소금이 좀 필요해요.', "We don't have any milk.|우유가 하나도 없어요."),
  problem: tip('불만도 공손하게', "I'm afraid를 앞에 붙이면 '죄송하지만'이라는 느낌이 나요.", "I'm afraid this is cold.|죄송하지만 이게 식었어요.", "I'm afraid there is a mistake.|죄송하지만 착오가 있는 것 같아요."),
  bank: tip('빌리다와 빌려주다', '내가 빌리면 borrow, 남에게 빌려주면 lend예요.', 'Can I borrow ten dollars?|십 달러 빌릴 수 있을까요?', 'I can lend you some money.|제가 돈을 좀 빌려줄게요.'),
  flight: tip('입국 심사 답은 짧게', '방문 목적에는 For vacation, On business처럼 짧게 답해도 충분해요.', 'For vacation.|휴가로요.', 'For about a week.|일주일쯤이요.'),
  job: tip('지금까지 해 온 일은 have worked', '예전부터 지금까지 이어진 일은 have와 for를 함께 써요.', 'I have lived here for ten years.|저는 여기서 십 년째 살고 있어요.', 'I have known her for a long time.|그녀와 알고 지낸 지 오래됐어요.'),
  tech: tip('try 뒤의 -ing', "try 뒤에 -ing를 쓰면 '한번 해 보세요'라는 뜻이에요.", 'Try clicking here.|여기를 한번 눌러 보세요.', 'Try using another browser.|다른 브라우저를 써 보세요.'),
  opinion: tip('생각을 부드럽게 말하기', 'I think를 앞에 두면 단정하는 느낌이 줄어요.', 'I think you are right.|당신 말이 맞는 것 같아요.', "I don't think so.|저는 그렇게 생각하지 않아요."),
};

const talk = (place: string, lines: string, ...qs: string[]): Talk => ({
  place,
  lines: lines.trim().split('\n').map((l) => { const [who, en, ko] = l.trim().split('|'); return { who: who as 'A' | 'B', en, ko }; }),
  // 보기의 첫째가 정답 (문제로 낼 때 섞는다)
  qs: qs.map((x) => { const [q, ...opts] = x.split('|'); return { q, opts }; }),
});
/** 단원마다 두 사람 대화 하나. B가 배우는 사람 몫 */
export const TALKS: Record<string, Talk> = {
  hello: talk('새 동료를 만났어요', `
A|Good morning! Are you new here?|좋은 아침이에요! 새로 오셨어요?
B|Yes, it is my first day.|네, 오늘이 첫날이에요.
A|Welcome! My name is Emma.|환영해요! 저는 에마예요.
B|Nice to meet you, Emma. I am Jun.|만나서 반가워요, 에마. 저는 준이에요.
A|Would you like some coffee?|커피 드실래요?
B|Yes, please. Thank you.|네, 주세요. 고마워요.`, '준에게 오늘은 어떤 날인가요?|첫 출근 날|생일|마지막 근무 날', '에마가 권한 것은?|커피|점심|산책'),
  family: talk('가족사진을 보면서', `
A|Is this your family?|이분들이 가족이에요?
B|Yes, this is my wife and my son.|네, 이쪽은 제 아내와 아들이에요.
A|He is so cute! How old is he?|정말 귀엽네요! 몇 살이에요?
B|He is five years old.|다섯 살이에요.
A|And who is this man?|그럼 이 남자분은 누구예요?
B|That is my brother. He lives in Canada.|제 남동생이에요. 캐나다에 살아요.`, '아들은 몇 살인가요?|다섯 살|세 살|열 살', '캐나다에 사는 사람은?|남동생|아내|아들'),
  cafe: talk('카페에서 주문하기', `
A|Hi, what can I get for you?|안녕하세요, 뭐 드릴까요?
B|Can I have an iced latte, please?|아이스 라테 한 잔 주시겠어요?
A|Sure. What size would you like?|네. 어떤 사이즈로 드릴까요?
B|A large one, please.|큰 걸로 주세요.
A|For here or to go?|드시고 가세요, 가져가세요?
B|To go, please.|가져갈게요.`, '손님이 주문한 음료는?|아이스 라테|뜨거운 라테|아이스티', '손님은 음료를 어떻게 하나요?|가져가요|마시고 가요|배달시켜요'),
  time: talk('회의 시간을 확인해요', `
A|What time is the meeting today?|오늘 회의가 몇 시예요?
B|It starts at two thirty.|두 시 반에 시작해요.
A|Oh no, I have a class until three.|어떡하죠, 저는 세 시까지 수업이 있어요.
B|Don't worry. You can come late.|걱정 마세요. 늦게 오셔도 돼요.
A|Thanks. How long is it?|고마워요. 얼마나 걸려요?
B|It will take about an hour.|한 시간쯤 걸릴 거예요.`, '회의는 언제 시작하나요?|두 시 반|두 시|세 시', '회의는 얼마나 걸리나요?|한 시간쯤|삼십 분쯤|두 시간쯤'),
  day: talk('아침 습관 이야기', `
A|You look tired today.|오늘 피곤해 보여요.
B|I woke up at five this morning.|오늘 아침 다섯 시에 일어났어요.
A|Five? Why so early?|다섯 시요? 왜 그렇게 일찍이요?
B|I go running before work.|출근 전에 달리기를 해요.
A|That is amazing. Do you eat breakfast?|대단하네요. 아침은 먹어요?
B|Yes, I always have eggs and toast.|네, 늘 달걀이랑 토스트를 먹어요.`, '일찍 일어난 이유는?|달리기를 하려고|회사가 멀어서|잠이 안 와서', '아침으로 먹는 것은?|달걀과 토스트|밥과 국|과일'),
  food: talk('식당에서 저녁을', `
A|Are you ready to order?|주문하시겠어요?
B|Yes. Is the chicken curry spicy?|네. 치킨 카레가 매운가요?
A|It is a little spicy, but very popular.|조금 맵지만 아주 인기 있어요.
B|Great. I will have that.|좋아요. 그걸로 할게요.
A|Anything to drink?|음료는요?
B|Just water, please.|물만 주세요.`, '치킨 카레는 어떤가요?|조금 맵지만 인기 있어요|전혀 안 매워요|다 팔렸어요', '손님이 고른 음료는?|물|콜라|맥주'),
  shop: talk('옷 가게에서', `
A|Can I help you find something?|찾으시는 거 있으세요?
B|Do you have this shirt in blue?|이 셔츠 파란색 있어요?
A|Yes, we do. What size do you need?|네, 있어요. 어떤 사이즈가 필요하세요?
B|Medium, please. Can I try it on?|중간 사이즈요. 입어 봐도 될까요?
A|Of course. The fitting room is over there.|그럼요. 탈의실은 저쪽이에요.
B|Thank you. How much is it?|고마워요. 얼마예요?`, '손님이 찾는 색은?|파란색|빨간색|검은색', '손님이 하고 싶은 것은?|입어 보기|환불하기|선물 포장하기'),
  way: talk('길을 물어봐요', `
A|Excuse me, how do I get to the museum?|실례지만 박물관에 어떻게 가요?
B|Go straight and turn right at the bank.|곧장 가다가 은행에서 오른쪽으로 도세요.
A|Is it far from here?|여기서 멀어요?
B|No, it is about ten minutes on foot.|아니요, 걸어서 십 분쯤이에요.
A|Can I take a bus?|버스 타도 돼요?
B|You can, but walking is faster.|돼요, 하지만 걷는 게 더 빨라요.`, '어디에서 오른쪽으로 도나요?|은행|박물관|버스 정류장', '더 빠른 방법은?|걷기|버스|택시'),
  travel: talk('호텔 체크인', `
A|Welcome. Do you have a reservation?|어서 오세요. 예약하셨어요?
B|Yes, it is under Kim, for two nights.|네, 김으로 이틀 밤이요.
A|May I see your passport, please?|여권 좀 보여 주시겠어요?
B|Here you are. Is breakfast included?|여기요. 아침이 포함돼 있나요?
A|Yes, from seven to ten on the first floor.|네, 일 층에서 일곱 시부터 열 시까지예요.
B|Great. What time is checkout?|좋네요. 체크아웃은 몇 시예요?`, '며칠 밤을 묵나요?|이틀|하루|사흘', '아침 식사는 어디서 하나요?|일 층|방|꼭대기 층'),
  office: talk('보고서를 부탁해요', `
A|Do you have a minute?|잠깐 시간 있어요?
B|Sure. What is it?|그럼요. 무슨 일이에요?
A|Can you finish the report by Thursday?|목요일까지 보고서를 끝낼 수 있어요?
B|I think so, but I need the sales numbers.|그럴 것 같은데, 매출 숫자가 필요해요.
A|I will email them to you now.|지금 이메일로 보내 줄게요.
B|Perfect. I will start this afternoon.|좋아요. 오늘 오후에 시작할게요.`, '보고서 마감은?|목요일|금요일|오늘', '보고서에 필요한 것은?|매출 숫자|새 컴퓨터|회의실'),
  health: talk('병원에서', `
A|What seems to be the problem?|어디가 불편하세요?
B|I have a fever and a sore throat.|열이 나고 목이 아파요.
A|How long have you been sick?|언제부터 아프셨어요?
B|Since yesterday morning.|어제 아침부터요.
A|Take this medicine and drink a lot of water.|이 약을 먹고 물을 많이 드세요.
B|Okay. Should I stay home from work?|네. 회사를 쉬어야 할까요?`, '언제부터 아팠나요?|어제 아침|오늘 아침|지난주', '의사가 권한 것은?|약 먹고 물 많이 마시기|운동하기|큰 병원 가기'),
  feel: talk('기분이 어때요?', `
A|Are you okay? You look worried.|괜찮아요? 걱정 있어 보여요.
B|I have a driving test tomorrow.|내일 운전면허 시험이 있어요.
A|You practiced a lot. You will be fine.|연습 많이 했잖아요. 잘할 거예요.
B|I hope it does not rain.|비가 안 왔으면 좋겠어요.
A|The weather will be sunny all day.|하루 종일 화창할 거래요.
B|Good. I feel better now.|다행이에요. 이제 기분이 나아졌어요.`, '걱정하는 이유는?|운전면허 시험|면접|여행', '내일 날씨는?|화창해요|비가 와요|눈이 와요'),
  phone: talk('미용실 예약 바꾸기', `
A|Hello, Star Hair. How can I help you?|안녕하세요, 스타 헤어입니다. 무엇을 도와드릴까요?
B|Hi, I need to change my appointment.|안녕하세요, 예약을 바꿔야 해요.
A|Sure. What day works for you?|네. 어떤 요일이 괜찮으세요?
B|Are you available on Friday at five?|금요일 다섯 시 되나요?
A|Five is full, but six is open.|다섯 시는 꽉 찼지만 여섯 시는 비어 있어요.
B|Six is fine. Thank you so much.|여섯 시 좋아요. 정말 고맙습니다.`, '전화한 이유는?|예약을 바꾸려고|가격을 물으려고|취소하려고', '새 예약 시간은?|금요일 여섯 시|금요일 다섯 시|토요일 여섯 시'),
  home: talk('집안일 나누기', `
A|The kitchen is a mess.|부엌이 엉망이에요.
B|I know. I will do the dishes.|그러게요. 제가 설거지할게요.
A|Then I will take out the trash.|그럼 저는 쓰레기를 버릴게요.
B|What about the laundry?|빨래는요?
A|We can do it tomorrow.|내일 하면 돼요.
B|Good idea. Let's watch a movie after this.|좋은 생각이에요. 이거 끝나고 영화 봐요.`, 'B가 맡은 일은?|설거지|쓰레기 버리기|빨래', '빨래는 언제 하나요?|내일|지금|주말'),
  hobby: talk('주말에 뭐 해요?', `
A|What do you usually do on weekends?|주말에 보통 뭐 해요?
B|I go hiking or read at home.|등산을 가거나 집에서 책을 읽어요.
A|What kind of books do you like?|어떤 책을 좋아해요?
B|I like history books the most.|역사책을 제일 좋아해요.
A|Really? You should visit the new museum.|정말요? 새로 생긴 박물관에 가 봐요.
B|I want to. Do you want to go together?|가고 싶어요. 같이 갈래요?`, 'B가 제일 좋아하는 책은?|역사책|소설|요리책', 'B가 제안한 것은?|박물관에 같이 가기|등산 가기|책 바꿔 읽기'),
  plan: talk('생일 파티에 초대해요', `
A|Are you free this Saturday?|이번 토요일에 시간 있어요?
B|I think so. Why?|그럴 것 같아요. 왜요?
A|It is my birthday. I am having a small party.|제 생일이에요. 작은 파티를 해요.
B|I would love to come! What time?|꼭 갈게요! 몇 시예요?
A|Around seven, at my place.|일곱 시쯤, 우리 집에서요.
B|Should I bring anything?|뭐 좀 가져갈까요?`, '파티는 어디서 하나요?|A의 집|식당|공원', '토요일은 무슨 날인가요?|A의 생일|B의 생일|결혼기념일'),
  past: talk('지갑을 잃어버렸어요', `
A|What is wrong?|무슨 일이에요?
B|I think I lost my wallet.|지갑을 잃어버린 것 같아요.
A|When did you last see it?|마지막으로 본 게 언제예요?
B|I paid for lunch about an hour ago.|한 시간쯤 전에 점심값을 냈어요.
A|Did you call the restaurant?|식당에 전화해 봤어요?
B|Not yet. I will call them right now.|아직이요. 지금 바로 전화해 볼게요.`, '잃어버린 물건은?|지갑|휴대폰|열쇠', 'B가 이제 할 일은?|식당에 전화하기|경찰서 가기|카드 만들기'),
  cook: talk('저녁을 같이 만들어요', `
A|What are you making?|뭐 만들어요?
B|Tomato pasta. Can you help me?|토마토 파스타요. 도와줄래요?
A|Sure. What should I do?|그럼요. 뭘 하면 돼요?
B|Please cut these onions.|이 양파 좀 잘라 주세요.
A|Do we have enough garlic?|마늘은 충분해요?
B|No, we need to buy some more.|아니요, 좀 더 사야 해요.`, 'A가 할 일은?|양파 자르기|면 삶기|설거지', '더 사야 하는 것은?|마늘|양파|토마토'),
  problem: talk('물건을 바꾸고 싶어요', `
A|Hi, how can I help you?|안녕하세요, 무엇을 도와드릴까요?
B|I bought this lamp, but it does not work.|이 램프를 샀는데 안 켜져요.
A|I am sorry about that. Do you have the receipt?|죄송합니다. 영수증 있으세요?
B|Yes, here it is. Can I exchange it?|네, 여기요. 교환할 수 있을까요?
A|I am afraid it is sold out. I can give you a refund.|죄송하지만 다 팔렸어요. 환불해 드릴 수 있어요.
B|That is fine. Thank you.|괜찮아요. 고맙습니다.`, '램프의 문제는?|안 켜져요|색이 달라요|깨졌어요', '결국 어떻게 하나요?|환불받아요|교환해요|수리해요'),
  bank: talk('소포 보내기', `
A|Next, please. How can I help you?|다음 분이요. 무엇을 도와드릴까요?
B|I want to send this package to Canada.|이 소포를 캐나다로 보내고 싶어요.
A|Regular mail or express?|일반 우편이요, 빠른우편이요?
B|How long does express take?|빠른우편은 얼마나 걸려요?
A|About four days. It costs forty dollars.|나흘쯤이요. 사십 달러예요.
B|Okay, I will take express.|네, 빠른우편으로 할게요.`, '빠른우편은 얼마나 걸리나요?|나흘쯤|하루|이 주', '소포는 어디로 가나요?|캐나다|호주|한국'),
  flight: talk('입국 심사', `
A|What is the purpose of your visit?|방문 목적이 뭐예요?
B|I am here on vacation.|휴가로 왔어요.
A|How long will you be staying?|얼마나 머무르실 거예요?
B|For six days.|엿새요.
A|Where will you stay?|어디서 묵으세요?
B|At a hotel near Central Park.|센트럴 파크 근처 호텔이요.`, '방문 목적은?|휴가|출장|유학', '얼마나 머무르나요?|엿새|사흘|한 달'),
  job: talk('면접을 봐요', `
A|Thank you for coming. Tell me about yourself.|와 주셔서 감사합니다. 자기소개를 해 주세요.
B|I have worked in marketing for four years.|저는 사 년 동안 마케팅 일을 했습니다.
A|What are you good at?|무엇을 잘하세요?
B|I am good at planning and teamwork.|계획 세우기와 협업을 잘합니다.
A|Why did you leave your last job?|지난 직장은 왜 그만두셨어요?
B|I wanted to try something new.|새로운 일을 해 보고 싶었습니다.`, '마케팅 경력은?|사 년|이 년|십 년', '지난 직장을 그만둔 이유는?|새로운 일을 해 보려고|이사해서|월급이 적어서'),
  tech: talk('인터넷이 안 돼요', `
A|Is your internet working?|인터넷 되나요?
B|No, mine stopped a few minutes ago.|아니요, 제 것도 몇 분 전에 멈췄어요.
A|I have to send a file before noon.|정오 전에 파일을 보내야 하는데요.
B|Try restarting the router.|공유기를 다시 켜 보세요.
A|I did, but it is still not working.|했는데 아직도 안 돼요.
B|Then use my phone's hotspot.|그럼 제 휴대폰 핫스팟을 쓰세요.`, 'A가 급한 이유는?|정오 전에 파일을 보내야 해서|회의가 있어서|전화를 기다려서', 'B가 마지막에 권한 것은?|휴대폰 핫스팟|공유기 새로 사기|카페 가기'),
  opinion: talk('여행지를 정해요', `
A|Should we go to the beach or the mountains?|바다로 갈까요, 산으로 갈까요?
B|I prefer the mountains. It is cooler there.|저는 산이 더 좋아요. 거기가 더 시원해요.
A|That is true, but the hotels are expensive.|맞아요, 하지만 호텔이 비싸요.
B|It depends on the season.|계절에 따라 달라요.
A|What about going in September?|구월에 가는 건 어때요?
B|I totally agree. It will be cheaper.|완전 찬성이에요. 더 쌀 거예요.`, 'B가 산을 고른 이유는?|더 시원해서|더 가까워서|호텔이 싸서', '언제 가기로 했나요?|구월|칠월|십이월'),
};
