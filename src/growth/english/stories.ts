// 연속 이야기 '파란 우산' 12화 (잘살자가 직접 쓴 것). 한 화는 앞뒤 두 장면이고 장면마다 내용을 묻는다
//  줄: 목소리 | 영어 | 해석. 목소리 N 해설, S 세나, D 댄(카페 주인), R 로즈(이웃 할머니), T 톰(기자)
//  Q 줄: 질문 | 정답 | 오답 | 오답
import type { Sentence, Unit } from './content';

export type Voice = 'f' | 'm' | 'n' | 'e' | 'g';
export interface SLine extends Sentence { who: string; voice: Voice }
export interface Scene { lines: SLine[]; qs: { q: string; opts: string[] }[] }
export interface Story { id: string; title: string; ko: string; level: Unit['level']; blurb: string; scenes: Scene[] }

export const CAST: Record<string, { name: string; voice: Voice }> = {
  N: { name: '', voice: 'n' }, S: { name: '세나', voice: 'f' }, D: { name: '댄', voice: 'm' }, R: { name: '로즈', voice: 'e' }, T: { name: '톰', voice: 'g' },
};

const RAW = `
# A1|Rain on Pine Street|비 오는 파인 거리|낯선 도시에서 맞은 첫 비, 세나에게 우산 하나가 생겨요.
N|Sena is new in the city.|세나는 이 도시에 새로 왔어요.
N|She came from Korea two weeks ago.|이 주 전에 한국에서 왔어요.
N|Today she is walking home, and it starts to rain.|오늘 집으로 걸어가는데 비가 오기 시작해요.
S|Oh no. I don't have an umbrella.|이런. 우산이 없는데.
N|She sees a small cafe and runs inside.|작은 카페를 보고 안으로 뛰어 들어가요.
D|Hello! You are very wet.|어서 오세요! 흠뻑 젖으셨네요.
Q|세나는 언제 이 도시에 왔나요?|이 주 전|어제|두 달 전
Q|세나는 왜 카페에 들어갔나요?|비를 피하려고|친구를 만나려고|일자리를 구하려고
--
S|Can I have a hot chocolate, please?|핫초코 한 잔 주세요.
D|Of course. Sit by the window.|그럼요. 창가에 앉으세요.
N|Next to the window, there is a blue umbrella.|창문 옆에 파란 우산이 있어요.
S|Excuse me, whose umbrella is this?|저기요, 이거 누구 우산이에요?
D|I don't know. It is always here when it rains.|몰라요. 비가 오면 늘 여기 있어요.
D|Please take it. You can bring it back tomorrow.|가져가세요. 내일 돌려주시면 돼요.
Q|댄은 우산에 대해 뭐라고 했나요?|비가 오면 늘 거기 있다|자기 우산이다|어제 산 것이다
Q|세나는 우산을 어떻게 하기로 했나요?|빌려 가서 내일 돌려준다|돈을 주고 산다|두고 간다

# A1|A Name Inside|안에 적힌 이름|집에 와서 우산을 펼친 세나가 뭔가를 발견해요.
N|At home, Sena opens the umbrella to dry it.|집에서 세나는 우산을 말리려고 펼쳐요.
N|She sees some small white letters inside.|안쪽에 작고 하얀 글자가 보여요.
S|To Rose. Come home soon.|로즈에게. 얼른 돌아와요.
S|Who is Rose?|로즈가 누구지?
N|Under the words, there is a date.|글자 아래에 날짜가 있어요.
N|It is from fifty years ago.|오십 년 전 날짜예요.
Q|우산 안쪽에는 무엇이 있었나요?|로즈에게 쓴 글|가게 전화번호|세나의 이름
Q|날짜는 얼마나 오래된 것인가요?|오십 년 전|오 년 전|십오 년 전
--
N|The next day, it is sunny.|다음 날은 해가 났어요.
N|Sena goes back to the cafe.|세나는 카페로 다시 가요.
S|Good morning. I have a question about the umbrella.|안녕하세요. 우산에 대해 물어볼 게 있어요.
D|Did you like it?|마음에 들었어요?
S|Yes, but look inside. Do you know Rose?|네, 그런데 안을 보세요. 로즈를 아세요?
D|Wow. I never looked inside. I don't know any Rose.|와. 안은 본 적이 없어요. 로즈라는 사람은 몰라요.
Q|댄은 로즈를 아나요?|모른다|어머니다|단골손님이다
Q|댄이 놀란 까닭은?|안쪽 글을 처음 봐서|우산이 망가져서|세나가 안 돌아올 줄 알아서

# A2|The Woman Upstairs|위층 할머니|세나가 이웃에게 인사를 하러 갔다가 뜻밖의 얼굴을 봐요.
N|Sena lives in an old building with three floors.|세나는 삼 층짜리 오래된 건물에 살아요.
N|She hasn't met her neighbors yet, so she bakes some cookies.|아직 이웃을 못 만나서 쿠키를 구워요.
N|She knocks on the door upstairs, and an old woman opens it.|위층 문을 두드리자 할머니가 문을 열어요.
S|Hi, I'm Sena. I just moved in downstairs.|안녕하세요, 세나예요. 얼마 전에 아래층에 이사 왔어요.
R|How kind of you, dear. Come in and have some tea.|참 친절하네요. 들어와서 차 한잔해요.
S|Thank you. I'd love to.|고맙습니다. 좋아요.
Q|세나는 이웃에게 무엇을 가져갔나요?|직접 구운 쿠키|꽃|파란 우산
Q|이웃은 세나를 어떻게 맞았나요?|차를 마시자고 했다|바쁘다고 했다|문을 열지 않았다
--
N|The room is full of old photographs.|방은 오래된 사진으로 가득해요.
N|In one of them, a young woman is holding an umbrella.|그중 하나에서 젊은 여자가 우산을 들고 있어요.
S|This is a lovely picture. Is this you?|멋진 사진이네요. 할머니세요?
R|Yes, that was me a long time ago.|맞아요, 아주 오래전 나예요.
S|I'm sorry, I didn't ask your name.|죄송해요, 성함을 안 여쭤봤네요.
R|It's Rose, dear. Everyone calls me Rose.|로즈예요. 다들 로즈라고 불러요.
Q|사진 속 여자는 누구인가요?|젊은 시절의 로즈|세나의 어머니|댄의 아내
Q|세나는 이웃의 이름을 언제 알았나요?|사진 얘기를 하다가|문 앞 이름표를 보고|댄에게 듣고

# A2|Fifty Years|오십 년|로즈가 오래 묻어 둔 이야기를 꺼내요.
S|Rose, I think I found something that belongs to you.|로즈, 할머니 물건을 찾은 것 같아요.
N|Sena runs downstairs and comes back with the umbrella.|세나는 아래층으로 뛰어가 우산을 가지고 돌아와요.
N|Rose looks at it and doesn't say anything for a while.|로즈는 우산을 보고 한동안 말이 없어요.
R|Where did you get this?|이거 어디서 났어요?
S|At the cafe on Pine Street.|파인 거리에 있는 카페에서요.
R|I left it there the day I said goodbye to Henry.|헨리와 헤어진 날 거기 두고 왔어요.
Q|로즈는 우산을 언제 두고 왔나요?|헨리와 헤어진 날|이사 온 날|지난주
Q|우산을 본 로즈는 어땠나요?|한동안 말이 없었다|크게 웃었다|화를 냈다
--
S|Who is Henry?|헨리가 누구예요?
R|He was a sailor, and he was my best friend.|선원이었고, 나의 가장 친한 친구였어요.
R|He asked me to marry him, but I was afraid.|나에게 청혼했는데, 나는 무서웠어요.
R|I told him to go, and I regretted it the next morning.|가라고 했고, 다음 날 아침에 후회했어요.
S|Did you ever see him again?|다시 만난 적이 있어요?
R|No. His ship had already left.|아니요. 배가 이미 떠난 뒤였어요.
Q|로즈는 왜 청혼을 거절했나요?|무서워서|다른 사람을 좋아해서|부모님이 반대해서
Q|다음 날 헨리는 어떻게 됐나요?|배를 타고 이미 떠났다|카페에서 기다렸다|편지를 보냈다

# A2|Who Puts It There?|누가 가져다 놓을까|비가 올 때마다 나타나는 우산. 세나가 카페에서 지켜봐요.
N|Sena can't stop thinking about the umbrella.|세나는 우산 생각을 멈출 수가 없어요.
S|If Rose left it fifty years ago, why is it still here?|로즈가 오십 년 전에 두고 갔다면, 왜 아직 여기 있죠?
D|That's strange. I only bought this cafe last year.|이상하네요. 저는 작년에야 이 카페를 샀거든요.
S|Does someone put it by the window when it rains?|비가 올 때 누가 창가에 두는 건가요?
D|Maybe. I'm usually busy in the kitchen.|그럴지도요. 저는 보통 주방에서 바빠요.
S|Then let's watch the window the next time it rains.|그럼 다음에 비 올 때 창문을 지켜봐요.
Q|댄은 언제 카페를 샀나요?|작년|오십 년 전|지난달
Q|두 사람은 무엇을 하기로 했나요?|비 오는 날 창문을 지켜본다|우산을 새로 산다|경찰에 알린다
--
N|On Thursday, dark clouds cover the sky.|목요일, 먹구름이 하늘을 덮어요.
N|Sena puts the umbrella back and hides behind the counter.|세나는 우산을 제자리에 두고 계산대 뒤에 숨어요.
N|An old man in a gray coat walks in quietly.|회색 코트를 입은 할아버지가 조용히 들어와요.
N|He takes the umbrella, dries it with a cloth, and puts it back.|우산을 들어 천으로 닦고는 다시 놓아요.
S|Excuse me, sir. Is that yours?|저기요, 할아버지. 그거 할아버지 건가요?
N|But the man has already gone out into the rain.|하지만 그는 이미 빗속으로 나간 뒤예요.
Q|노인은 우산을 어떻게 했나요?|닦아서 다시 놓았다|가지고 나갔다|펼쳐서 썼다
Q|세나는 노인과 이야기했나요?|벌써 나가서 못 했다|오래 이야기했다|전화번호를 받았다

# A2|A Reporter Named Tom|톰이라는 기자|혼자 풀기 어려운 수수께끼, 도와줄 사람이 나타나요.
T|I heard you're looking for someone in a gray coat.|회색 코트를 입은 사람을 찾는다고 들었어요.
S|How do you know that?|그걸 어떻게 아세요?
T|Dan told me. I'm Tom. I write for the local paper.|댄이 말해 줬어요. 저는 톰이에요. 지역 신문에 글을 써요.
S|Can you help me find him?|그 사람 찾는 걸 도와줄 수 있어요?
T|I can try, but you have to tell me the whole story.|해 볼게요. 대신 이야기를 전부 들려줘야 해요.
S|All right, but please don't write about Rose.|좋아요, 하지만 로즈 이야기는 쓰지 말아 주세요.
Q|톰의 직업은 무엇인가요?|지역 신문 기자|선원|카페 직원
Q|세나는 톰에게 무엇을 부탁했나요?|로즈 이야기를 쓰지 말 것|신문에 크게 실을 것|댄에게 비밀로 할 것
--
N|They spend the whole afternoon at the library.|둘은 오후 내내 도서관에서 보내요.
T|Look at this. Here is a list of ships from that year.|이거 봐요. 그해 배들의 명단이에요.
S|There are three sailors named Henry.|헨리라는 선원이 세 명이네요.
T|One moved to Canada, and one died young.|한 명은 캐나다로 갔고, 한 명은 젊어서 죽었어요.
S|What about the third one?|세 번째는요?
T|Henry Walsh. He came back to this city ten years ago.|헨리 월시. 십 년 전에 이 도시로 돌아왔어요.
Q|도서관에서 무엇을 찾았나요?|그해 배와 선원 명단|로즈의 일기|카페의 옛 사진
Q|세 번째 헨리는 어떻게 됐나요?|십 년 전 이 도시로 돌아왔다|캐나다에 산다|젊어서 죽었다

# B1|The House by the Harbor|항구 옆 집|주소는 찾았지만, 문은 쉽게 열리지 않아요.
N|Tom finds an address near the harbor.|톰이 항구 근처 주소를 알아내요.
S|What if he doesn't want to talk to us?|우리와 얘기하고 싶어 하지 않으면 어쩌죠?
T|Then at least we'll know that we tried.|그래도 해 보긴 했다는 건 남잖아요.
N|A woman in her forties answers the door.|사십 대 여자가 문을 열어요.
S|We're looking for Mr. Walsh. Does he live here?|월시 씨를 찾고 있어요. 여기 사시나요?
N|She says he is her uncle, but he has been in the hospital since Friday.|그녀는 월시 씨가 삼촌인데 금요일부터 병원에 있다고 말해요.
Q|문을 연 사람은 누구인가요?|헨리의 조카|헨리의 아내|헨리의 딸
Q|헨리는 지금 어디 있나요?|병원|바다|카페
--
S|Friday? That was the day after the rain.|금요일이요? 비 온 다음 날이네요.
T|He walked home without an umbrella.|우산 없이 집에 걸어간 거예요.
S|He could have used the blue one, but he left it there.|파란 우산을 쓸 수도 있었는데 두고 갔어요.
T|Why would anyone do that?|왜 그랬을까요?
S|Because he thought Rose might need it.|로즈에게 필요할지도 모른다고 생각한 거죠.
N|For a moment, neither of them could speak.|잠시 둘 다 말을 잇지 못했어요.
Q|헨리는 왜 우산을 쓰지 않았나요?|로즈에게 필요할까 봐|망가져 있어서|비가 그쳐서
Q|헨리가 병원에 간 때는 언제인가요?|비 온 다음 날|십 년 전|비 오기 전날

# B1|Telling Rose|로즈에게 말하기|좋은 소식일까, 아픈 소식일까. 세나는 망설여요.
S|I don't know how to tell her.|어떻게 말해야 할지 모르겠어요.
D|Just be honest. She deserves to know.|솔직하게 말해요. 로즈는 알 자격이 있어요.
S|What if it makes her sad?|슬퍼하시면 어떡해요?
D|She has been sad for fifty years. This might change it.|오십 년을 슬퍼하셨어요. 이 일로 달라질지도 몰라요.
N|That evening, Sena climbs the stairs slowly.|그날 저녁, 세나는 계단을 천천히 올라가요.
N|She has practiced the sentence all day, but now she can't remember it.|하루 종일 그 문장을 연습했는데 지금은 기억이 안 나요.
Q|댄은 뭐라고 조언했나요?|솔직하게 말하라|말하지 말라|편지를 쓰라
Q|계단을 오르는 세나의 마음은?|긴장했다|화가 났다|신이 났다
--
S|Rose, Henry is alive. He lives in this city.|로즈, 헨리가 살아 있어요. 이 도시에 살아요.
N|Rose puts down her cup very carefully.|로즈는 찻잔을 아주 조심스럽게 내려놓아요.
R|Say that again, please.|다시 말해 줄래요?
S|He's been taking care of your umbrella all this time.|그동안 내내 할머니 우산을 돌봐 왔어요.
R|That foolish man. He never could throw anything away.|바보 같은 사람. 뭐든 버리질 못했지.
N|She was laughing, but her eyes were full of tears.|로즈는 웃고 있었지만 눈에는 눈물이 가득했어요.
Q|로즈가 '바보 같은 사람'이라고 한 까닭은?|반갑고 뭉클해서|정말 미워서|거짓말이라고 생각해서
Q|헨리는 그동안 무엇을 했나요?|우산을 돌봤다|로즈를 신문에서 찾았다|카페를 샀다

# B1|Visiting Hours|면회 시간|오십 년 만의 병실 앞, 로즈가 멈춰 서요.
N|The hospital allows visitors until eight o'clock.|병원은 여덟 시까지 면회할 수 있어요.
N|Rose stops in front of the door and fixes her hair.|로즈는 문 앞에 멈춰 머리를 매만져요.
R|I look terrible, don't I?|나 엉망이죠?
S|You look wonderful. Do you want me to come in with you?|정말 멋지세요. 같이 들어갈까요?
R|No, dear. I ran away once. I have to do this myself.|아니에요. 한 번 도망쳤으니 이번엔 내가 직접 해야죠.
N|She takes a deep breath and opens the door.|로즈는 숨을 깊이 들이쉬고 문을 열어요.
Q|로즈는 왜 혼자 들어가려 하나요?|예전에 도망친 일을 스스로 풀고 싶어서|한 명만 들어갈 수 있어서|세나가 바빠서
Q|병원은 몇 시까지 면회할 수 있나요?|여덟 시|여섯 시|열 시
--
N|Sena waits in the hallway for almost an hour.|세나는 복도에서 거의 한 시간을 기다려요.
N|Then she hears something she didn't expect.|그러다 뜻밖의 소리를 들어요.
N|Two old people are laughing like teenagers.|두 노인이 십 대처럼 웃고 있어요.
R|Sena, come and meet Henry.|세나, 와서 헨리를 만나 봐요.
R|He says he isn't sick at all. He just likes the soup here.|하나도 안 아프대요. 그냥 여기 수프가 좋다네요.
S|I'm so glad to finally meet you, sir.|드디어 뵙게 되어 정말 기뻐요.
Q|세나가 복도에서 들은 뜻밖의 소리는?|웃음소리|울음소리|다투는 소리
Q|헨리는 병원에 대해 뭐라고 농담했나요?|수프가 좋아서 있다|침대가 편하다|간호사가 친구다

# B1|What Tom Wrote|톰이 쓴 글|톰은 약속을 지킬까요? 신문을 펼친 세나가 놀라요.
N|A week later, Dan puts a newspaper on Sena's table.|일주일 뒤 댄이 세나의 탁자에 신문을 놓아요.
D|You'd better read page five.|오 면을 읽어 보는 게 좋겠어요.
S|He promised he wouldn't write about Rose.|로즈 얘기는 안 쓰겠다고 약속했는데.
D|Read it first, and then get angry.|먼저 읽고, 화는 그다음에 내요.
N|The title says, "Who Needs an Umbrella?"|제목은 '누구에게 우산이 필요할까'예요.
N|There are no names in the story at all.|이야기에는 이름이 하나도 없어요.
Q|세나는 왜 화가 날 뻔했나요?|톰이 약속을 어긴 줄 알고|댄이 신문을 버려서|기사 제목이 틀려서
Q|톰의 글에는 무엇이 없었나요?|사람 이름|제목|날씨 이야기
--
S|He asked people to leave an old umbrella at the cafe.|톰이 사람들에게 안 쓰는 우산을 카페에 두라고 부탁했네요.
D|So that anyone can borrow one when it rains.|비 올 때 누구나 빌려 갈 수 있게요.
S|That's actually a beautiful idea.|정말 멋진 생각이네요.
D|I hope so, because we already have forty of them.|그러길 바라요. 벌써 마흔 개나 들어왔거든요.
N|Sena looks around and starts to laugh.|세나는 주위를 둘러보고 웃기 시작해요.
N|There are umbrellas in every corner of the room.|방 구석구석에 우산이 있어요.
Q|톰의 기사는 무엇을 부탁했나요?|안 쓰는 우산을 카페에 두기|카페에서 돈 모으기|로즈에게 편지 쓰기
Q|우산이 몇 개나 들어왔나요?|마흔 개|네 개|열네 개

# B1|A Job Offer|뜻밖의 제안|세나에게도 결정할 일이 생겨요.
D|I've been meaning to ask you something.|전부터 물어보고 싶은 게 있었어요.
D|This place has never been so busy, and I can't run it alone.|여기가 이렇게 바빴던 적이 없어서 혼자 운영할 수가 없어요.
S|Are you offering me a job?|저한테 일자리를 제안하는 거예요?
D|I'm offering you half of the cafe.|카페의 절반을 제안하는 거예요.
S|Dan, I was planning to go back to Korea in the spring.|댄, 저는 봄에 한국으로 돌아갈 계획이었어요.
D|I know. That's why I'm asking you now.|알아요. 그래서 지금 묻는 거예요.
Q|댄은 세나에게 무엇을 제안했나요?|카페의 절반|시간제 일자리|한국행 비행기표
Q|세나의 원래 계획은 무엇이었나요?|봄에 한국으로 돌아가기|톰과 신문 만들기|항구 근처로 이사하기
--
N|That night, Sena tells Rose about the offer.|그날 밤 세나는 로즈에게 제안 이야기를 해요.
R|I can't tell you what to do, dear.|어떻게 하라고는 말 못 해요.
R|But I can tell you what it feels like to leave too early.|하지만 너무 일찍 떠나는 게 어떤 기분인지는 말해 줄 수 있죠.
S|What if I stay and it doesn't work out?|남았다가 잘 안되면 어쩌죠?
R|Then you'll have a story instead of a question.|그러면 물음표 대신 이야기가 하나 남겠지.
N|Sena didn't sleep much, but by morning she knew her answer.|세나는 잠을 거의 못 잤지만, 아침이 되자 답을 알았어요.
Q|로즈의 말뜻은 무엇인가요?|해 보지 않으면 의문만 남는다|이야기를 많이 읽어야 한다|빨리 떠나는 게 낫다
Q|아침에 세나는 어땠나요?|마음을 정했다|아직도 몰랐다|한국으로 떠났다

# B1|When It Rains Again|다시 비가 오면|일 년 뒤, 파인 거리에 다시 비가 내려요.
N|It has been a year since Sena first ran into the cafe.|세나가 처음 카페로 뛰어 들어온 지 일 년이 됐어요.
N|The sign outside now says "The Blue Umbrella."|이제 간판에는 '파란 우산'이라고 적혀 있어요.
N|Rose and Henry sit by the window every Thursday.|로즈와 헨리는 목요일마다 창가에 앉아요.
R|You've let the soup get cold again, Henry.|헨리, 또 수프를 식혔네요.
T|I still think this would make a great book.|저는 아직도 이게 멋진 책이 될 것 같아요.
S|Then you should write it. We'll give you free coffee.|그럼 써 보세요. 커피는 공짜로 드릴게요.
Q|카페의 새 이름은 무엇인가요?|파란 우산|파인 거리|로즈와 헨리
Q|톰은 이 이야기로 무엇을 하고 싶어 하나요?|책을 쓰고 싶어 한다|영화를 찍고 싶어 한다|잊고 싶어 한다
--
N|Suddenly the door opens, and a young man runs in from the rain.|갑자기 문이 열리고 젊은 남자가 빗속에서 뛰어 들어와요.
N|He looks tired, lost, and very wet.|지치고, 길을 잃고, 흠뻑 젖은 모습이에요.
S|Hello! You look like you could use something hot.|어서 오세요! 따뜻한 게 필요해 보이시네요.
N|Sena remembers exactly how he feels.|세나는 그 마음이 어떤지 정확히 기억해요.
S|Take one of these when you leave. You can bring it back tomorrow.|가실 때 하나 가져가세요. 내일 돌려주시면 돼요.
N|Outside, the rain falls softly on Pine Street.|밖에는 파인 거리에 비가 부드럽게 내려요.
Q|세나는 왜 그 남자의 마음을 잘 아나요?|일 년 전 자신도 똑같았으니까|같은 나라에서 와서|톰에게 들어서
Q|세나가 마지막에 한 말은 누가 했던 말과 같나요?|댄|헨리|톰`;

export const STORIES: Story[] = RAW.trim().split(/\n(?=# )/).map((b, i) => {
  const [h, ...rest] = b.split('\n');
  const [level, title, ko, blurb] = h.slice(2).split('|');
  return {
    id: `st${String(i + 1).padStart(2, '0')}`, level: level as Unit['level'], title, ko, blurb,
    scenes: rest.join('\n').split('\n--\n').map((sc) => {
      const ls = sc.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => l.split('|'));
      return {
        lines: ls.filter((l) => l[0] !== 'Q').map(([who, en, k]) => ({ who, voice: CAST[who].voice, en, ko: k })),
        qs: ls.filter((l) => l[0] === 'Q').map(([, q, ...opts]) => ({ q, opts })),
      };
    }),
  };
});
export const storyById = (id: string) => STORIES.find((s) => s.id === id);
