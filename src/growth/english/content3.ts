// 영어 레슨 내용 셋째 묶음: 중급 단원 여섯 개 (25~30단원)와 표현 설명, 대화
import type { Talk, Tip, Unit } from './content';
import { talk, tip, unit } from './parse';

export const UPPER: Unit[] = [
  unit('meet2', '회의에서 의견 내기', '🧑‍💼', 'B2', `
agenda|회의 안건|What is on the agenda today?|오늘 회의 안건이 뭐예요?
propose|제안하다|I would like to propose a change.|한 가지 변화를 제안하고 싶어요.
concern|우려, 걱정거리|My main concern is the cost.|제일 걱정되는 건 비용이에요.
alternative|대안|Do we have an alternative?|대안이 있나요?
realistic|현실적인|Is that a realistic goal?|그게 현실적인 목표인가요?
objection|반대 의견|Does anyone have an objection?|반대 의견 있으신 분 있나요?
summary|요약|I will write a short summary.|제가 짧게 요약해 둘게요.
deadline extension|마감 연장|We asked for a deadline extension.|우리는 마감 연장을 요청했어요.`, `
I see your point, but I have a concern.|무슨 말씀인지 알지만, 걱정되는 점이 있어요.
What if we started a week earlier?|일주일 일찍 시작하면 어떨까요?
Could we come back to that later?|그건 나중에 다시 얘기해도 될까요?
I would rather test it on a small group first.|먼저 작은 그룹에 시험해 보는 게 좋겠어요.
That sounds good in theory, but it may not be realistic.|이론은 좋은데 현실적이지 않을 수 있어요.
Let me make sure I understood you correctly.|제가 제대로 이해했는지 확인할게요.`),
  unit('claim', '항의하고 해결 받기', '📣', 'B2', `
complaint|불만, 항의|I would like to make a complaint.|항의할 일이 있어요.
defective|결함이 있는|The product was defective.|제품에 결함이 있었어요.
warranty|품질 보증|Is it still under warranty?|아직 보증 기간인가요?
replacement|교체품|They sent me a replacement.|교체품을 보내 줬어요.
inconvenience|불편|Sorry for the inconvenience.|불편을 드려 죄송합니다.
compensation|보상|We are entitled to compensation.|우리는 보상받을 권리가 있어요.
overcharge|돈을 더 받다|I think you overcharged me.|돈을 더 받으신 것 같아요.
supervisor|책임자|May I speak to your supervisor?|책임자와 이야기할 수 있을까요?`, `
I have been waiting for more than two weeks.|이 주 넘게 기다리고 있어요.
This is not what I ordered.|이건 제가 주문한 게 아니에요.
I was told it would arrive by Monday.|월요일까지 온다고 들었어요.
Is there anything you can do about it?|어떻게 해 주실 수 있는 게 있나요?
I would appreciate it if you could check again.|다시 확인해 주시면 감사하겠습니다.
If it cannot be fixed, I would like a full refund.|고칠 수 없다면 전액 환불받고 싶어요.`),
  unit('lease', '집 구하기와 계약', '🔑', 'B2', `
landlord|집주인|The landlord lives upstairs.|집주인이 위층에 살아요.
tenant|세입자|The last tenant moved out in May.|지난 세입자는 오월에 나갔어요.
deposit|보증금|How much is the deposit?|보증금이 얼마예요?
utilities|공과금|Are utilities included in the rent?|집세에 공과금이 포함되나요?
furnished|가구가 딸린|Is the apartment furnished?|아파트에 가구가 있나요?
neighborhood|동네|It is a quiet neighborhood.|조용한 동네예요.
maintenance|관리, 보수|Who pays for maintenance?|관리비는 누가 내나요?
move in|이사 들어오다|When can I move in?|언제 이사 들어올 수 있어요?`, `
I am looking for a two-bedroom apartment near the station.|역 근처에 방 두 개짜리 아파트를 찾고 있어요.
How long is the contract?|계약 기간이 얼마나 돼요?
Would it be possible to lower the rent a little?|집세를 조금 낮춰 주실 수 있을까요?
The bathroom needs to be repaired before I move in.|제가 들어오기 전에 욕실을 고쳐야 해요.
What happens if I need to leave early?|일찍 나가야 하면 어떻게 되나요?
I will get my deposit back when I move out.|이사 나갈 때 보증금을 돌려받을 거예요.`),
  unit('news2', '뉴스와 세상 이야기', '🗞️', 'B2', `
headline|기사 제목|Did you see the headline this morning?|오늘 아침 기사 제목 봤어요?
trend|흐름, 추세|This trend will not last long.|이 추세는 오래가지 않을 거예요.
affect|영향을 주다|How does it affect ordinary people?|그게 보통 사람들에게 어떤 영향을 줘요?
shortage|부족|There is a shortage of doctors.|의사가 부족해요.
predict|예측하다|No one can predict the future.|누구도 미래를 예측할 수 없어요.
aging|고령화되는|Korea is an aging society.|한국은 고령화 사회예요.
policy|정책|The new policy starts in March.|새 정책은 삼월에 시작돼요.
source|출처|Always check the source.|늘 출처를 확인하세요.`, `
According to the news, prices will rise again.|뉴스에 따르면 물가가 또 오를 거래요.
It has become much harder to buy a house.|집 사기가 훨씬 더 어려워졌어요.
The number of babies being born keeps falling.|태어나는 아기 수가 계속 줄고 있어요.
I am not sure if that story is true.|그 이야기가 사실인지 잘 모르겠어요.
More and more people are working from home.|집에서 일하는 사람이 점점 늘고 있어요.
What do you think will happen next?|다음엔 어떤 일이 생길 것 같아요?`),
  unit('regret', '후회와 가정', '🌀', 'B2', `
should have|~했어야 했다|I should have listened to you.|당신 말을 들었어야 했어요.
could have|~할 수도 있었다|We could have won the game.|우리가 경기를 이길 수도 있었어요.
wish|~라면 좋겠다고 바라다|I wish I had more free time.|자유 시간이 더 많으면 좋겠어요.
opportunity|기회|I missed a great opportunity.|좋은 기회를 놓쳤어요.
hesitate|망설이다|Don't hesitate to ask.|망설이지 말고 물어보세요.
consequence|결과, 대가|Every choice has a consequence.|모든 선택에는 결과가 따라요.
hindsight|지나고 나서 보는 눈|In hindsight, it was a mistake.|지나고 보니 실수였어요.
move on|털고 나아가다|It is time to move on.|이제 털고 나아갈 때예요.`, `
If I were you, I would talk to her first.|제가 당신이라면 먼저 그녀와 얘기할 거예요.
I should have saved more money when I was younger.|더 젊었을 때 돈을 더 모았어야 했어요.
I wish I had started learning English earlier.|영어를 더 일찍 배우기 시작했더라면 좋았을 거예요.
If it had not rained, we would have gone hiking.|비가 안 왔다면 등산을 갔을 거예요.
You could have told me the truth.|저한테 사실을 말해 줄 수도 있었잖아요.
It is never too late to start again.|다시 시작하기에 너무 늦은 때란 없어요.`),
  unit('story', '내 이야기 길게 하기', '📖', 'B2', `
at first|처음에는|At first, I did not like it.|처음에는 마음에 안 들었어요.
eventually|결국에는|Eventually, we became friends.|결국 우리는 친구가 됐어요.
turning point|전환점|That was the turning point of my life.|그게 제 인생의 전환점이었어요.
challenge|어려운 도전|It was the biggest challenge of my career.|제 경력에서 가장 큰 도전이었어요.
achieve|이루다|What do you want to achieve this year?|올해 이루고 싶은 게 뭐예요?
overcome|이겨 내다|She overcame her fear of water.|그녀는 물에 대한 두려움을 이겨 냈어요.
memorable|기억에 남는|It was a memorable day.|기억에 남는 날이었어요.
meanwhile|그러는 동안|Meanwhile, my sister was waiting outside.|그러는 동안 언니는 밖에서 기다리고 있었어요.`, `
Let me tell you what happened last night.|어젯밤에 무슨 일이 있었는지 얘기해 줄게요.
I was about to leave when the phone rang.|막 나가려는데 전화가 울렸어요.
I had never been so nervous in my life.|살면서 그렇게 긴장한 적이 없었어요.
The more I practiced, the more confident I became.|연습할수록 자신감이 생겼어요.
It turned out to be the best decision I have ever made.|알고 보니 제가 한 최고의 결정이었어요.
Looking back, I learned a lot from that experience.|돌아보면 그 경험에서 많이 배웠어요.`),
];

export const UPPER_TIPS: Record<string, Tip> = {
  meet2: tip('반대는 한 번 받아 주고', "바로 No라고 하기보다 I see your point처럼 상대 말을 먼저 받아 준 다음 but으로 이어요. 훨씬 덜 부딪혀요.", 'I see your point, but it is risky.|무슨 말인지 알지만 위험해요.', 'You may be right, but let us check.|맞을 수도 있지만 확인해 봐요.'),
  claim: tip('따질수록 공손하게', "I would appreciate it if you could는 '~해 주시면 감사하겠다'는 말이지만, 꼭 해 달라는 뜻이 담겨 항의할 때도 잘 통해요.", 'I would appreciate it if you could help.|도와주시면 감사하겠습니다.', 'I would appreciate a quick reply.|빨리 답해 주시면 감사하겠습니다.'),
  lease: tip('조심스럽게 묻는 말', "값을 깎을 때 Can you보다 Would it be possible to가 부드러워요. 거절당해도 서로 덜 민망해요.", 'Would it be possible to pay later?|나중에 내도 될까요?', 'Would it be possible to see the room?|방을 볼 수 있을까요?'),
  news2: tip('들은 이야기를 전할 때', '내 의견이 아니라 들은 말이면 According to나 I heard that을 앞에 붙여요. 확실하지 않다는 느낌도 같이 전해져요.', 'According to the report, sales fell.|보고서에 따르면 매출이 줄었어요.', 'I heard that the store closed.|그 가게가 문을 닫았다고 들었어요.'),
  regret: tip('지난 일을 되돌아볼 때', "should have 뒤에는 gone, told처럼 지난 일을 나타내는 꼴이 와요. '했어야 했는데 안 했다'는 뜻이에요.", 'I should have gone home.|집에 갔어야 했어요.', 'I should not have said that.|그 말을 하지 말았어야 했어요.'),
  story: tip('이야기에 순서를 붙여요', 'At first, then, eventually 같은 말만 넣어도 이야기가 길고 매끄럽게 이어져요.', 'At first, it was hard.|처음에는 힘들었어요.', 'Eventually, it got easier.|결국 쉬워졌어요.'),
};

export const UPPER_TALKS: Record<string, Talk> = {
  meet2: talk('새 일정을 두고 회의해요', `
A|I propose that we launch the app in March.|삼월에 앱을 출시하자고 제안합니다.
B|I see your point, but I have a concern about testing.|말씀은 알겠지만 테스트가 걱정돼요.
A|What exactly are you worried about?|정확히 어떤 점이 걱정되세요?
B|We only have two weeks, and that is not realistic.|시간이 이 주뿐인데, 그건 현실적이지 않아요.
A|Then what would you suggest instead?|그럼 대신 어떻게 하면 좋을까요?
B|What if we started with a small group of users?|적은 수의 사용자부터 시작하면 어떨까요?`, 'B가 걱정하는 것은?|테스트할 시간|앱의 가격|광고 방법', 'B가 내놓은 대안은?|적은 사용자로 먼저 시작하기|출시를 취소하기|직원을 더 뽑기'),
  claim: talk('고장 난 제품을 항의해요', `
A|Customer service, how can I help you?|고객 센터입니다, 무엇을 도와드릴까요?
B|I bought a heater last week, but it stopped working.|지난주에 히터를 샀는데 작동을 멈췄어요.
A|I am sorry for the inconvenience. Do you have the receipt?|불편을 드려 죄송합니다. 영수증 있으세요?
B|Yes, and it is still under warranty.|네, 그리고 아직 보증 기간이에요.
A|We can repair it, but it will take ten days.|수리해 드릴 수 있지만 열흘 걸려요.
B|That is too long. I would rather get a replacement.|너무 길어요. 차라리 교체품을 받고 싶어요.`, '제품에 무슨 일이 있었나요?|작동을 멈췄다|색이 달랐다|아직 안 왔다', '손님이 바라는 것은?|새 제품으로 교체|열흘 걸리는 수리|할인 쿠폰'),
  lease: talk('집을 보러 갔어요', `
A|As you can see, the living room gets a lot of sunlight.|보시다시피 거실에 햇빛이 잘 들어요.
B|It is lovely. Are utilities included in the rent?|정말 좋네요. 집세에 공과금이 포함되나요?
A|Water is included, but you pay for electricity.|수도는 포함인데 전기는 따로 내세요.
B|I see. Would it be possible to lower the deposit?|그렇군요. 보증금을 낮출 수 있을까요?
A|I can ask the landlord. When do you want to move in?|집주인에게 물어볼게요. 언제 들어오고 싶으세요?
B|As soon as possible, ideally by the end of the month.|되도록 빨리요, 이달 말까지면 제일 좋아요.`, '세입자가 따로 내는 것은?|전기 요금|수도 요금|인터넷 요금', '손님이 낮추고 싶어 하는 것은?|보증금|관리비|이사 비용'),
  news2: talk('뉴스를 보며 이야기해요', `
A|Did you hear that bus fares are going up again?|버스 요금이 또 오른다는 거 들었어요?
B|Yes, according to the news, it starts next month.|네, 뉴스에 따르면 다음 달부터래요.
A|It really affects people who commute every day.|매일 출퇴근하는 사람들에게 영향이 커요.
B|That is why more people are riding bikes these days.|그래서 요즘 자전거 타는 사람이 늘고 있죠.
A|Do you think the trend will continue?|그 추세가 계속될 것 같아요?
B|Probably, especially if the city builds more bike roads.|아마도요, 특히 시에서 자전거 길을 더 만들면요.`, '무엇이 오르나요?|버스 요금|기름값|집세', '요즘 늘어난 것은?|자전거를 타는 사람|버스를 타는 사람|차를 사는 사람'),
  regret: talk('놓친 기회를 이야기해요', `
A|You look down today. Is everything okay?|오늘 기운이 없어 보여요. 괜찮아요?
B|I turned down a job offer, and now I regret it.|일자리 제안을 거절했는데 지금 후회돼요.
A|Why did you say no?|왜 거절했어요?
B|I was afraid of moving to another city.|다른 도시로 이사하는 게 두려웠어요.
A|If I were you, I would call them back.|제가 당신이라면 다시 전화해 볼 거예요.
B|You are right. I should not have given up so easily.|맞아요. 그렇게 쉽게 포기하지 말았어야 했어요.`, 'B가 후회하는 일은?|일자리 제안을 거절한 것|이사를 간 것|전화를 끊은 것', 'A의 조언은?|다시 전화해 보기|잊어버리기|다른 도시로 가기'),
  story: talk('첫 마라톤 이야기를 해요', `
A|I heard you ran a marathon. How was it?|마라톤 뛰었다면서요. 어땠어요?
B|At first, I thought I would never finish.|처음에는 절대 못 끝낼 줄 알았어요.
A|What kept you going?|무엇 덕분에 계속 뛸 수 있었어요?
B|My daughter was waiting at the finish line.|딸이 결승선에서 기다리고 있었거든요.
A|That must have been a memorable moment.|정말 기억에 남는 순간이었겠어요.
B|It was. Looking back, it was a turning point for me.|맞아요. 돌아보면 제게 전환점이었어요.`, '결승선에서 기다린 사람은?|딸|아내|친구', 'B에게 마라톤은 어떤 의미였나요?|인생의 전환점|다시는 하기 싫은 일|그냥 운동'),
};
