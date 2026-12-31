// 문장 패턴 30개 (잘살자가 직접 쓴 것). 틀 하나로 여섯 문장을 바로 말하는 연습
//  첫 줄: 난이도 | 틀 | 뜻 | 언제 쓰나. 그다음 줄부터: 영어 | 해석 | (같은 뜻의 다른 답)
import type { Sentence, Unit } from './content';

export interface Pattern { id: string; level: Unit['level']; en: string; ko: string; why: string; sentences: Sentence[] }

const RAW = `
A1|I want to ...|~하고 싶어요|하고 싶은 일을 말하는 가장 쉬운 틀이에요. to 뒤에는 동사를 그대로 써요.
I want to go home.|집에 가고 싶어요.
I want to eat something hot.|뭔가 뜨거운 걸 먹고 싶어요.
I want to learn how to drive.|운전하는 법을 배우고 싶어요.
I want to stay here a little longer.|여기 조금 더 있고 싶어요.
I want to talk to you.|당신과 얘기하고 싶어요.
I don't want to be late.|늦고 싶지 않아요.

A1|Can I ...?|~해도 돼요?|부탁이나 허락을 구할 때 하루에도 몇 번씩 써요. 더 공손하게는 Could I라고 해요.
Can I sit here?|여기 앉아도 돼요?
Can I use your phone for a second?|잠깐 전화 좀 써도 돼요?
Can I pay by card?|카드로 내도 돼요?
Can I ask you something?|뭐 좀 물어봐도 돼요?
Can I try this on?|이거 입어 봐도 돼요?
Can I get a glass of water?|물 한 잔 주시겠어요?

A1|I have to ...|~해야 해요|어쩔 수 없이 해야 하는 일에 써요. 빨리 말하면 '햅터'처럼 들려요.
I have to go now.|이제 가야 해요.
I have to get up early tomorrow.|내일 일찍 일어나야 해요.
I have to finish this today.|오늘 이걸 끝내야 해요.
I have to pick up my daughter.|딸을 데리러 가야 해요.
You don't have to worry.|걱정하지 않아도 돼요.
Do I have to pay now?|지금 내야 해요?

A1|There is ... / There are ...|~가 있어요|무엇이 있다고 처음 꺼낼 때 써요. 하나면 is, 여럿이면 are예요.
There is a bank near here.|이 근처에 은행이 있어요.
There is a problem with my order.|제 주문에 문제가 있어요.
There are two people in front of me.|제 앞에 두 명이 있어요.
There is no milk in the fridge.|냉장고에 우유가 없어요.
Is there a restroom here?|여기 화장실이 있어요?
Are there any seats left?|남은 자리가 있어요?

A1|I'm going to ...|~할 거예요|이미 마음먹은 계획을 말해요. 편하게는 I'm gonna라고 해요.
I'm going to take a shower.|샤워할 거예요.
I'm going to call her tonight.|오늘 밤에 그녀에게 전화할 거예요.
I'm going to work from home tomorrow.|내일은 집에서 일할 거예요.
I'm going to order pizza.|피자 시킬 거예요.
It's going to rain soon.|곧 비가 올 거예요.
What are you going to do?|뭐 할 거예요?

A1|How about ...?|~는 어때요?|제안할 때 써요. 뒤에는 이름이나 ing 꼴이 와요.
How about this weekend?|이번 주말은 어때요?
How about some coffee?|커피 어때요?
How about taking a short break?|잠깐 쉬는 건 어때요?
How about meeting at six?|여섯 시에 만나는 건 어때요?
How about the blue one?|파란 거는 어때요?
How about eating out tonight?|오늘 밤 외식하는 건 어때요?

A2|I'm trying to ...|~하려고 하는 중이에요|노력하고 있다는 느낌을 줘요. 습관을 바꾸는 얘기에 딱 맞아요.
I'm trying to save money.|돈을 모으려고 하는 중이에요.
I'm trying to sleep earlier.|더 일찍 자려고 하는 중이에요.
I'm trying to eat less sugar.|설탕을 덜 먹으려고 하는 중이에요.
I'm trying to find my keys.|열쇠를 찾는 중이에요.
I'm not trying to be rude.|무례하게 굴려는 게 아니에요.
What are you trying to say?|무슨 말을 하려는 거예요?

A2|I was about to ...|막 ~하려던 참이었어요|바로 직전이었다는 말이에요. 전화가 딱 맞춰 왔을 때 써 보세요.
I was about to call you.|막 전화하려던 참이었어요.
I was about to leave.|막 나가려던 참이었어요.
I was about to say the same thing.|저도 막 같은 말을 하려던 참이었어요.
I was about to fall asleep.|막 잠들려던 참이었어요.
I was about to order without you.|당신 빼고 막 주문하려던 참이었어요.
We were about to give up.|우리는 막 포기하려던 참이었어요.

A2|It takes ... to ...|~하는 데 ~가 걸려요|시간이 얼마나 드는지 말해요. 주어를 사람으로 하지 않는 게 핵심이에요.
It takes an hour to get there.|거기까지 한 시간 걸려요.
It takes ten minutes to walk home.|집까지 걸어서 십 분 걸려요.
It takes time to get used to it.|익숙해지는 데는 시간이 걸려요.
It took me two days to finish it.|그걸 끝내는 데 이틀 걸렸어요.
It doesn't take long to cook.|요리하는 데 오래 안 걸려요.
How long does it take to get to the airport?|공항까지 얼마나 걸려요?

A2|I used to ...|예전에는 ~했어요|지금은 안 하는 옛날 습관이에요. '유스터'라고 붙여 말해요.
I used to live in Busan.|예전에는 부산에 살았어요.
I used to smoke.|예전에는 담배를 피웠어요.
I used to be shy.|예전에는 수줍음이 많았어요.
We used to work together.|우리는 예전에 같이 일했어요.
There used to be a cinema here.|예전에는 여기 영화관이 있었어요.
I didn't use to like coffee.|예전에는 커피를 안 좋아했어요.

A2|Do you mind if I ...?|~해도 괜찮을까요?|Can I보다 조심스러운 말이에요. 괜찮으면 No, go ahead라고 답해요.
Do you mind if I open the window?|창문 열어도 괜찮을까요?
Do you mind if I join you?|같이 해도 괜찮을까요?
Do you mind if I sit here?|여기 앉아도 괜찮을까요?
Do you mind if I ask your age?|나이를 여쭤봐도 괜찮을까요?
Do you mind if I turn on the light?|불을 켜도 괜찮을까요?
Do you mind if I leave a little early?|조금 일찍 가도 괜찮을까요?

A2|I'm not sure if ...|~인지 잘 모르겠어요|딱 잘라 말하기 어려울 때 써요. 거절을 부드럽게 할 때도 좋아요.
I'm not sure if I can make it.|제가 갈 수 있을지 잘 모르겠어요.
I'm not sure if this is right.|이게 맞는지 잘 모르겠어요.
I'm not sure if she likes me.|그녀가 저를 좋아하는지 잘 모르겠어요.
I'm not sure if the store is open.|가게가 열었는지 잘 모르겠어요.
I'm not sure if I locked the door.|문을 잠갔는지 잘 모르겠어요.
I'm not sure if it's a good idea.|그게 좋은 생각인지 잘 모르겠어요.

A2|You should ...|~해 봐요, ~하는 게 좋아요|강한 명령이 아니라 가벼운 추천이에요. 맛집을 권할 때도 써요.
You should try this place.|이 집 한번 가 봐요.
You should see a doctor.|병원에 가 보는 게 좋아요.
You should get some rest.|좀 쉬는 게 좋아요.
You shouldn't skip breakfast.|아침을 거르지 않는 게 좋아요.
Maybe we should take a taxi.|택시를 타는 게 좋을 것 같아요.
What should I wear?|뭘 입는 게 좋을까요?

A2|That's why ...|그래서 ~한 거예요|이유를 먼저 말하고 결과를 이을 때 써요.
That's why I called you.|그래서 전화한 거예요.
That's why I don't drive at night.|그래서 밤에는 운전을 안 해요.
That's why she was upset.|그래서 그녀가 속상했던 거예요.
That's why we moved here.|그래서 우리가 여기로 이사 온 거예요.
That's why I always bring an umbrella.|그래서 저는 늘 우산을 가지고 다녀요.
Is that why you're so tired?|그래서 그렇게 피곤한 거예요?

A2|I feel like ...|~하고 싶은 기분이에요, ~인 것 같아요|기분이나 느낌을 편하게 말해요. ing를 붙이면 '하고 싶다', 문장을 붙이면 '~인 것 같다'예요.
I feel like eating noodles.|면이 당겨요.
I don't feel like going out today.|오늘은 나가고 싶지 않아요.
I feel like taking a walk.|산책하고 싶은 기분이에요.
I feel like I forgot something.|뭔가 잊은 것 같아요.
I feel like I'm getting a cold.|감기 기운이 있는 것 같아요.
What do you feel like doing?|뭐 하고 싶어요?

B1|I've been ...ing|계속 ~하고 있어요|예전에 시작해서 지금도 이어지는 일이에요. 면접과 자기소개에서 빛나요.
I've been working here for three years.|여기서 삼 년째 일하고 있어요.
I've been studying English every day.|매일 영어를 공부하고 있어요.
I've been waiting for an hour.|한 시간째 기다리고 있어요.
I've been thinking about it.|계속 생각하고 있어요.
It's been raining since last night.|어젯밤부터 계속 비가 오고 있어요.
How long have you been living here?|여기 산 지 얼마나 됐어요?

B1|I should have ...|~했어야 했는데|이미 지난 일을 아쉬워할 때 써요. '슈더브'처럼 짧게 붙여 말해요.
I should have told you earlier.|더 일찍 말했어야 했는데.
I should have brought a jacket.|재킷을 가져왔어야 했는데.
I should have booked in advance.|미리 예약했어야 했는데.
I shouldn't have eaten so much.|그렇게 많이 먹지 말았어야 했는데.
You should have seen his face.|그 사람 표정을 봤어야 했어요.
We should have taken the subway.|지하철을 탔어야 했는데.

B1|I'm looking forward to ...|~가 기대돼요|to 뒤에 동사 원형이 아니라 이름이나 ing 꼴이 와요. 메일 끝인사로도 써요.
I'm looking forward to the trip.|여행이 기대돼요.
I'm looking forward to seeing you.|만나는 게 기대돼요.
I'm looking forward to working with you.|함께 일하게 되어 기대돼요.
I'm really looking forward to the weekend.|주말이 정말 기대돼요.
I'm not looking forward to Monday.|월요일이 반갑지 않아요.
Are you looking forward to it?|기대돼요?

B1|It depends on ...|~에 따라 달라요|바로 답하기 어려울 때 시간을 벌어 주는 말이에요.
It depends on the weather.|날씨에 따라 달라요.
It depends on how much it costs.|얼마인지에 따라 달라요.
It depends on who is coming.|누가 오는지에 따라 달라요.
It depends on my schedule.|제 일정에 따라 달라요.
It depends on what you want to do.|뭘 하고 싶은지에 따라 달라요.
The price depends on the size.|가격은 크기에 따라 달라요.

B1|What I mean is ...|제 말은 ~라는 거예요|오해를 풀거나 다시 설명할 때 써요. 회의에서 특히 쓸모 있어요.
What I mean is we need more time.|제 말은 시간이 더 필요하다는 거예요.
What I mean is it's not your fault.|제 말은 당신 잘못이 아니라는 거예요.
What I mean is the plan is too risky.|제 말은 그 계획이 너무 위험하다는 거예요.
What I like about it is the color.|그거에서 마음에 드는 건 색이에요.
What I need is a good night's sleep.|제게 필요한 건 푹 자는 거예요.
What matters is how you feel.|중요한 건 당신 기분이에요.

B1|If I were you, I would ...|저라면 ~할 거예요|조언을 부드럽게 건네요. was가 아니라 were를 써요.
If I were you, I would wait.|저라면 기다릴 거예요.
If I were you, I would talk to him.|저라면 그와 얘기할 거예요.
If I were you, I would take the job.|저라면 그 일을 할 거예요.
If I were you, I wouldn't worry about it.|저라면 그건 걱정 안 할 거예요.
If I were you, I would get a second opinion.|저라면 다른 사람 의견도 들어 볼 거예요.
What would you do if you were me?|당신이 저라면 어떻게 하겠어요?

B1|I ended up ...ing|결국 ~하게 됐어요|계획과 다르게 흘러간 이야기에 써요. 원어민이 정말 자주 쓰는 틀이에요.
I ended up staying home.|결국 집에 있게 됐어요.
I ended up buying both.|결국 둘 다 사게 됐어요.
I ended up falling asleep on the sofa.|결국 소파에서 잠들어 버렸어요.
We ended up walking all the way.|결국 끝까지 걸어가게 됐어요.
She ended up quitting her job.|그녀는 결국 일을 그만두게 됐어요.
How did you end up living here?|어쩌다 여기 살게 됐어요?

B1|I'm used to ...|~에 익숙해요|used to(예전에 했다)와 헷갈리기 쉬워요. be가 있으면 '익숙하다'예요.
I'm used to getting up early.|일찍 일어나는 데 익숙해요.
I'm used to the noise.|소음에 익숙해요.
I'm not used to spicy food.|매운 음식에 익숙하지 않아요.
I'm not used to speaking in public.|사람들 앞에서 말하는 데 익숙하지 않아요.
You'll get used to it soon.|곧 익숙해질 거예요.
It took a while to get used to the weather.|날씨에 익숙해지는 데 시간이 좀 걸렸어요.

B1|Would you rather ... or ...?|~와 ~ 중에 뭐가 더 좋아요?|둘 중 하나를 고르게 할 때 써요. 답은 I'd rather로 해요.
Would you rather eat in or go out?|집에서 먹을래요, 나가서 먹을래요?
Would you rather call or text?|전화가 좋아요, 문자가 좋아요?
I'd rather stay home tonight.|오늘 밤엔 차라리 집에 있을래요.
I'd rather not talk about it.|그 얘기는 안 하고 싶어요.
I'd rather walk than wait for the bus.|버스를 기다리느니 걸을래요.
Would you rather sit inside or outside?|안에 앉을래요, 밖에 앉을래요?

B2|I was wondering if ...|혹시 ~할 수 있을까 해서요|영어에서 가장 부드러운 부탁이에요. 과거형이지만 지금 묻는 말이에요.
I was wondering if you could help me.|혹시 도와주실 수 있을까 해서요.
I was wondering if I could leave early today.|혹시 오늘 일찍 가도 될까 해서요.
I was wondering if you had a minute.|혹시 잠깐 시간 되시나 해서요.
I was wondering if there was any update.|혹시 새로운 소식이 있나 해서요.
I was wondering if you wanted to have lunch.|혹시 점심 같이 할까 해서요.
I was wondering if we could reschedule.|혹시 일정을 다시 잡을 수 있을까 해서요.

B2|There's no point in ...ing|~해 봐야 소용없어요|헛수고라고 말할 때 써요. 조금 단호한 느낌이에요.
There's no point in arguing.|다퉈 봐야 소용없어요.
There's no point in waiting any longer.|더 기다려 봐야 소용없어요.
There's no point in blaming anyone.|누굴 탓해 봐야 소용없어요.
There's no point in buying a new one.|새걸 사 봐야 소용없어요.
There's no point in going if it's closed.|닫았으면 가 봐야 소용없어요.
What's the point in worrying now?|이제 와서 걱정한들 무슨 소용이에요?

B2|The thing is, ...|사실은 말이죠, ~|하기 어려운 말을 꺼낼 때 앞에 붙여요. 듣는 사람이 준비하게 해 줘요.
The thing is, I already made plans.|사실은 이미 약속을 잡았어요.
The thing is, we don't have enough money.|사실은 돈이 충분하지 않아요.
The thing is, I never got your message.|사실은 당신 메시지를 못 받았어요.
The thing is, he doesn't know yet.|사실은 그가 아직 몰라요.
The thing is, I'm not good at saying no.|사실은 제가 거절을 잘 못해요.
The thing is, it's harder than it looks.|사실은 보기보다 어려워요.

B2|As far as I know, ...|제가 알기로는 ~|확실하지 않을 때 책임을 덜어 주는 말이에요. 회사에서 자주 써요.
As far as I know, the meeting is still on.|제가 알기로는 회의는 그대로 해요.
As far as I know, he left the company.|제가 알기로는 그는 회사를 떠났어요.
As far as I know, it's free.|제가 알기로는 무료예요.
As far as I know, nobody has complained.|제가 알기로는 아무도 불평하지 않았어요.
As far as I can tell, everything is fine.|제가 보기에는 다 괜찮아요.
As far as I remember, we paid already.|제 기억으로는 이미 돈을 냈어요.

B2|I can't help ...ing|~하지 않을 수가 없어요|참으려 해도 저절로 된다는 말이에요. '도울 수 없다'가 아니에요.
I can't help laughing.|웃지 않을 수가 없어요.
I can't help worrying about her.|그녀를 걱정하지 않을 수가 없어요.
I can't help checking my phone.|자꾸 휴대폰을 보게 돼요.
I couldn't help overhearing you.|본의 아니게 말씀하시는 걸 들었어요.
I can't help feeling a little nervous.|조금 긴장되는 건 어쩔 수 없어요.
I can't help it.|저도 어쩔 수가 없어요.

B2|Now that ...|이제 ~하니까|상황이 바뀌어서 할 수 있게 된 일을 말해요.
Now that you mention it, he did look tired.|말을 듣고 보니 그가 정말 피곤해 보였어요.
Now that I have a car, I can visit you more often.|이제 차가 있으니 더 자주 갈 수 있어요.
Now that the kids are asleep, let's watch something.|이제 아이들이 자니까 뭐 좀 봐요.
Now that it's over, I can relax.|이제 끝났으니 쉴 수 있어요.
Now that I think about it, you were right.|이제 와 생각해 보니 당신 말이 맞았어요.
Now that we're all here, let's start.|이제 다 모였으니 시작해요.`;

export const PATTERNS: Pattern[] = RAW.trim().split(/\n\s*\n/).map((b, i) => {
  const [h, ...ls] = b.split('\n');
  const [level, en, ko, why] = h.split('|');
  return {
    id: `pt${String(i + 1).padStart(2, '0')}`, level: level as Unit['level'], en, ko, why,
    sentences: ls.map((l) => { const [e, k, alt] = l.split('|'); return { en: e, ko: k, ...(alt ? { alt: [alt] } : {}) }; }),
  };
});
export const patternById = (id: string) => PATTERNS.find((p) => p.id === id);
