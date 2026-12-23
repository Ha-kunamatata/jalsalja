// 주제별 단어장 (잘살자가 직접 쓴 것). 묶음마다 20개, 다섯 개씩 네 번에 나눠 배운다
//  한 줄에 하나: 영어 | 뜻 | 예문 | 예문 뜻 | 맞게 치는 다른 답
import type { Unit, Word } from './content';

export interface Deck { id: string; title: string; mark: string; level: Unit['level']; words: Word[] }
const deck = (id: string, title: string, mark: string, level: Unit['level'], t: string): Deck => ({
  id, title, mark, level,
  words: t.trim().split('\n').map((l) => {
    const [en, ko, ex, exKo, alt] = l.trim().split('|');
    return { en, ko, ex, exKo, ...(alt ? { alt: alt.split(',') } : {}) };
  }),
});

export const DECKS: Deck[] = [
  deck('dverb', '매일 쓰는 동사', '🏃', 'A1', `
go|가다|I go to the gym after work.|저는 퇴근하고 헬스장에 가요.
come|오다|Can you come here?|이리 와 줄래요?
eat|먹다|We eat dinner at seven.|우리는 일곱 시에 저녁을 먹어요.
drink|마시다|I drink a lot of water.|저는 물을 많이 마셔요.
give|주다|Please give me a minute.|잠깐만 시간을 주세요.
take|가지고 가다, 타다|I take the bus to work.|저는 버스를 타고 출근해요.
make|만들다|Let's make some pasta.|파스타를 만들어요.
see|보다, 보이다|I can see the sea from here.|여기서 바다가 보여요.
hear|들리다|I cannot hear you well.|잘 안 들려요.
speak|말하다|Do you speak Korean?|한국어 할 줄 아세요?
write|쓰다|Please write your name here.|여기에 이름을 써 주세요.
sit|앉다|Can I sit here?|여기 앉아도 돼요?
stand|서다|You do not have to stand.|서 있지 않아도 돼요.
open|열다|Can you open the window?|창문 좀 열어 줄래요?
close|닫다|Please close the door.|문 좀 닫아 주세요.|shut
start|시작하다|Let's start now.|지금 시작해요.|begin
stop|멈추다|The bus did not stop.|버스가 멈추지 않았어요.
help|돕다|Can you help me?|도와줄래요?
know|알다|I know that song.|저 그 노래 알아요.
want|원하다|Do you want some tea?|차 마실래요?`),
  deck('ddesc', '모양과 상태', '📏', 'A1', `
big|큰|They live in a big house.|그들은 큰 집에 살아요.
long|긴|It was a long day.|긴 하루였어요.
short|짧은, 키가 작은|She has short hair.|그녀는 머리가 짧아요.
tall|키가 큰, 높은|My son is very tall.|제 아들은 키가 아주 커요.
new|새로운|I bought a new phone.|새 휴대폰을 샀어요.
old|오래된, 나이 든|This is an old building.|이건 오래된 건물이에요.
young|어린, 젊은|He looks young.|그는 젊어 보여요.
fast|빠른, 빨리|You walk so fast.|정말 빨리 걷네요.
slow|느린|The internet is slow today.|오늘 인터넷이 느려요.
heavy|무거운|This bag is too heavy.|이 가방은 너무 무거워요.
light|가벼운, 빛|My laptop is very light.|제 노트북은 아주 가벼워요.
full|가득 찬, 배부른|I am full, thank you.|배불러요, 고마워요.
empty|비어 있는|The bottle is empty.|병이 비었어요.
dirty|더러운|My shoes are dirty.|신발이 더러워요.
quiet|조용한|This cafe is quiet.|이 카페는 조용해요.
loud|시끄러운, 소리가 큰|The music is too loud.|음악 소리가 너무 커요.
easy|쉬운|The test was easy.|시험이 쉬웠어요.
strong|강한, 진한|I like strong coffee.|저는 진한 커피를 좋아해요.
weak|약한|My phone signal is weak.|휴대폰 신호가 약해요.
beautiful|아름다운|What a beautiful view!|정말 아름다운 경치네요!`),
  deck('dbody', '몸', '🖐️', 'A1', `
head|머리|My head hurts.|머리가 아파요.
face|얼굴|Wash your face first.|먼저 얼굴을 씻어요.
eye|눈|Something is in my eye.|눈에 뭐가 들어갔어요.
ear|귀|My left ear hurts.|왼쪽 귀가 아파요.
nose|코|My nose is cold.|코가 시려요.
mouth|입|Open your mouth, please.|입을 벌려 주세요.
tooth|이, 치아|I broke a tooth.|이가 부러졌어요.
hair|머리카락|I need to wash my hair.|머리를 감아야 해요.
neck|목|My neck is stiff.|목이 뻣뻣해요.
shoulder|어깨|My shoulder is sore.|어깨가 쑤셔요.
arm|팔|He broke his arm.|그는 팔이 부러졌어요.
hand|손|Raise your hand.|손을 드세요.
finger|손가락|I cut my finger.|손가락을 베었어요.
back|등, 허리|My back hurts when I sit.|앉으면 허리가 아파요.
stomach|배, 위|My stomach hurts.|배가 아파요.
leg|다리|My leg is tired.|다리가 피곤해요.
knee|무릎|She hurt her knee.|그녀는 무릎을 다쳤어요.
foot|발|My foot is asleep.|발이 저려요.
skin|피부|I have dry skin.|저는 피부가 건조해요.
heart|심장, 마음|Running is good for your heart.|달리기는 심장에 좋아요.`),
  deck('dcloth', '옷과 색깔', '👕', 'A1', `
clothes|옷|I need new clothes.|새 옷이 필요해요.
pants|바지|These pants are too long.|이 바지는 너무 길어요.
skirt|치마|That skirt looks good on you.|그 치마 잘 어울려요.
coat|외투|Take your coat.|외투 챙겨요.
shoes|신발|Please take off your shoes.|신발을 벗어 주세요.
socks|양말|I lost one of my socks.|양말 한 짝을 잃어버렸어요.
hat|모자|He always wears a hat.|그는 늘 모자를 써요.
gloves|장갑|My gloves are in the car.|제 장갑은 차에 있어요.
glasses|안경|I wear glasses at work.|저는 일할 때 안경을 써요.
umbrella|우산|You should take an umbrella.|우산을 챙기는 게 좋겠어요.
wear|입다, 쓰다|What should I wear?|뭐 입을까요?
red|빨간색|She drives a red car.|그녀는 빨간 차를 몰아요.
blue|파란색|Do you have this in blue?|이거 파란색 있어요?
green|초록색|The light is green now.|이제 초록불이에요.
yellow|노란색|I bought yellow flowers.|노란 꽃을 샀어요.
black|검은색|I like black coffee.|저는 블랙커피를 좋아해요.
white|하얀색|He is wearing a white shirt.|그는 하얀 셔츠를 입고 있어요.
brown|갈색|She has brown eyes.|그녀는 눈이 갈색이에요.
gray|회색|The sky is gray today.|오늘 하늘이 회색이에요.|grey
dark|어두운|It gets dark early in winter.|겨울에는 일찍 어두워져요.`),
  deck('dfood', '먹거리', '🍎', 'A1', `
apple|사과|I eat an apple every morning.|저는 매일 아침 사과를 먹어요.
banana|바나나|This banana is not ripe.|이 바나나는 안 익었어요.
grape|포도|This grape is sour.|이 포도는 셔요.
peach|복숭아|This peach is so sweet.|이 복숭아는 정말 달아요.
potato|감자|Peel the potato first.|먼저 감자 껍질을 벗기세요.
onion|양파|Can you chop the onion?|양파 좀 썰어 줄래요?
garlic|마늘|I love garlic bread.|저는 마늘빵을 정말 좋아해요.
carrot|당근|I put a carrot in the salad.|샐러드에 당근을 넣었어요.
bread|빵|This bread is still warm.|이 빵은 아직 따뜻해요.
egg|달걀|How would you like your egg?|달걀은 어떻게 해 드릴까요?
cheese|치즈|Extra cheese, please.|치즈 추가해 주세요.
butter|버터|Spread some butter on it.|거기에 버터를 바르세요.
milk|우유|We are out of milk.|우유가 떨어졌어요.
sugar|설탕|No sugar for me, please.|저는 설탕 빼 주세요.
pepper|후추, 고추|Add a little pepper.|후추를 조금 넣으세요.
beef|소고기|Is this beef or pork?|이거 소고기예요, 돼지고기예요?
pork|돼지고기|I do not eat pork.|저는 돼지고기를 안 먹어요.
fish|생선, 물고기|The fish here is great.|여기 생선이 맛있어요.
soup|국, 수프|This soup is too salty.|이 국은 너무 짜요.
snack|간식|I need a snack.|간식이 필요해요.`),
  deck('dtime', '때와 횟수', '⏳', 'A1', `
now|지금|I am busy now.|저는 지금 바빠요.
later|나중에|See you later.|나중에 봐요.
soon|곧|He will be here soon.|그는 곧 올 거예요.
before|~ 전에|Call me before you leave.|출발하기 전에 전화해요.
after|~ 후에|Let's talk after lunch.|점심 먹고 얘기해요.
always|항상|She is always on time.|그녀는 항상 시간을 지켜요.
usually|보통|I usually drive to work.|저는 보통 운전해서 출근해요.
often|자주|Do you come here often?|여기 자주 와요?
sometimes|가끔|I sometimes skip breakfast.|저는 가끔 아침을 걸러요.
never|절대 ~ 않다|I never eat late at night.|저는 밤늦게 절대 안 먹어요.
once|한 번|I have met him once.|그를 한 번 만난 적 있어요.
twice|두 번|I brush my teeth twice a day.|저는 하루에 두 번 이를 닦아요.
again|다시|Can you say that again?|다시 말해 줄래요?
minute|분, 잠깐|It takes a minute.|잠깐이면 돼요.
hour|시간|I waited for an hour.|한 시간 기다렸어요.
month|달, 월|I get paid every month.|저는 매달 월급을 받아요.
year|해, 년|This year went by fast.|올해는 빨리 지나갔어요.
afternoon|오후|I have a class this afternoon.|오늘 오후에 수업이 있어요.
evening|저녁|What are you doing this evening?|오늘 저녁에 뭐 해요?
tonight|오늘 밤|It will snow tonight.|오늘 밤에 눈이 올 거예요.`),
  deck('dplace', '장소', '🏙️', 'A1', `
house|집, 주택|Their house has a garden.|그들의 집에는 정원이 있어요.
school|학교|My daughter walks to school.|제 딸은 학교에 걸어가요.
bank|은행|The bank closes at four.|은행은 네 시에 닫아요.
store|가게|Is the store open today?|오늘 가게 열어요?|shop
restaurant|식당|I know a good restaurant.|좋은 식당을 알아요.
library|도서관|I study at the library.|저는 도서관에서 공부해요.
park|공원, 주차하다|Let's walk in the park.|공원에서 걸어요.
museum|박물관|The museum is free on Mondays.|박물관은 월요일에 무료예요.
pharmacy|약국|Is there a pharmacy nearby?|근처에 약국이 있어요?|drugstore
market|시장|I buy fruit at the market.|저는 시장에서 과일을 사요.
church|교회|The church is on the corner.|교회는 모퉁이에 있어요.
beach|해변|We spent all day at the beach.|우리는 하루 종일 해변에 있었어요.
mountain|산|The mountain is covered in snow.|산이 눈으로 덮였어요.
river|강|We rode bikes along the river.|우리는 강을 따라 자전거를 탔어요.
street|거리, 길|Cross the street here.|여기서 길을 건너세요.
corner|모퉁이, 구석|Turn left at the corner.|모퉁이에서 왼쪽으로 도세요.
bridge|다리 (강을 건너는)|The bridge is closed today.|오늘은 다리가 통제됐어요.
building|건물|My office is in that building.|제 사무실은 저 건물에 있어요.
city|도시|Seoul is a big city.|서울은 큰 도시예요.
country|나라, 시골|Which country are you from?|어느 나라에서 오셨어요?`),
  deck('dhome', '집 안 물건', '🛋️', 'A2', `
door|문|Someone is at the door.|문 앞에 누가 있어요.
window|창문|The window is open.|창문이 열려 있어요.
wall|벽|There is a clock on the wall.|벽에 시계가 있어요.
floor|바닥, 층|I dropped it on the floor.|그걸 바닥에 떨어뜨렸어요.
chair|의자|This chair is comfortable.|이 의자는 편해요.
desk|책상|My desk is a mess.|제 책상은 엉망이에요.
bed|침대|I am still in bed.|저는 아직 침대에 있어요.
pillow|베개|I need a softer pillow.|더 푹신한 베개가 필요해요.
blanket|담요, 이불|Can I get another blanket?|담요 하나 더 주시겠어요?
towel|수건|The towel is wet.|수건이 젖었어요.
soap|비누|We need more soap.|비누가 더 필요해요.
mirror|거울|Look in the mirror.|거울을 봐요.
lamp|램프, 등|Turn off the lamp, please.|램프 좀 꺼 주세요.
fridge|냉장고|The milk is in the fridge.|우유는 냉장고에 있어요.|refrigerator
knife|칼|Be careful with that knife.|그 칼 조심해요.
spoon|숟가락|Can I have a spoon?|숟가락 하나 주시겠어요?
bowl|그릇, 사발|I had a bowl of rice.|밥 한 그릇 먹었어요.
bottle|병|I carry a water bottle.|저는 물병을 가지고 다녀요.
key|열쇠|I cannot find my key.|열쇠를 못 찾겠어요.
box|상자|What is in the box?|상자 안에 뭐가 있어요?`),
  deck('dpeople', '사람과 성격', '🙂', 'A2', `
friend|친구|She is my best friend.|그녀는 제 가장 친한 친구예요.
guest|손님|We have a guest tonight.|오늘 밤에 손님이 와요.
boss|상사|My boss is on vacation.|제 상사는 휴가 중이에요.
stranger|낯선 사람|A stranger helped me.|낯선 사람이 저를 도와줬어요.
parents|부모님|My parents live in Daegu.|부모님은 대구에 사세요.
cousin|사촌|My cousin is getting married.|사촌이 결혼해요.
kind|친절한|The staff were very kind.|직원들이 아주 친절했어요.
funny|웃긴, 재미있는|He tells funny stories.|그는 웃긴 이야기를 해요.
shy|수줍음이 많은|I was shy as a child.|저는 어릴 때 수줍음이 많았어요.
honest|솔직한, 정직한|To be honest, I forgot.|솔직히 말하면 잊어버렸어요.
polite|예의 바른|Your son is so polite.|아드님이 참 예의 바르네요.
rude|무례한|That was a rude question.|그건 무례한 질문이었어요.
smart|똑똑한|She is smart and funny.|그녀는 똑똑하고 재미있어요.|clever
lazy|게으른|I feel lazy on Sundays.|일요일에는 게을러져요.
brave|용감한|That was very brave of you.|정말 용감했어요.
patient|참을성 있는, 환자|Please be patient.|조금만 참아 주세요.
careful|조심하는|Be careful on the stairs.|계단에서 조심해요.
friendly|다정한, 상냥한|Everyone here is friendly.|여기 사람들은 모두 상냥해요.
famous|유명한|He is a famous singer.|그는 유명한 가수예요.
popular|인기 있는|This place is popular.|여기는 인기 있는 곳이에요.`),
  deck('dfeel', '기분과 느낌', '💭', 'A2', `
excited|신난, 들뜬|I am excited about the trip.|여행 때문에 신나요.
nervous|긴장한|I get nervous before tests.|저는 시험 전에 긴장해요.
bored|지루해하는|The kids are bored.|아이들이 지루해해요.
surprised|놀란|I was surprised by the price.|가격을 보고 놀랐어요.
scared|무서워하는|She is scared of dogs.|그녀는 개를 무서워해요.|afraid
lonely|외로운|He felt lonely at first.|그는 처음에 외로웠어요.
proud|자랑스러운|I am proud of you.|당신이 자랑스러워요.
jealous|질투하는, 부러운|I am a little jealous.|조금 부러워요.
embarrassed|창피한, 당황한|I was so embarrassed.|너무 창피했어요.
disappointed|실망한|I was disappointed with the food.|음식에 실망했어요.
confused|헷갈리는|I am confused about the time.|시간이 헷갈려요.
upset|속상한|She is upset with me.|그녀는 저 때문에 속상해해요.
calm|침착한, 차분한|Try to stay calm.|침착하려고 해 봐요.
comfortable|편안한|These shoes are comfortable.|이 신발은 편해요.
hungry|배고픈|Are you hungry?|배고파요?
thirsty|목마른|I am so thirsty.|너무 목말라요.
sleepy|졸린|I get sleepy after lunch.|점심 먹으면 졸려요.
grateful|고마워하는|I am grateful for your help.|도와줘서 정말 고마워요.|thankful
stressed|스트레스 받는|I am stressed about work.|일 때문에 스트레스를 받아요.
interested|관심 있는|I am interested in history.|저는 역사에 관심이 있어요.`),
  deck('dverb2', '한 걸음 더, 동사', '🔁', 'A2', `
ask|묻다, 부탁하다|Can I ask a question?|질문 하나 해도 돼요?
answer|대답하다, 답|Please answer the phone.|전화 좀 받아 주세요.
tell|말해 주다|Tell me about your day.|오늘 어땠는지 말해 줘요.
listen|귀 기울여 듣다|Please listen carefully.|잘 들어 주세요.
watch|지켜보다, 보다|I watch the news every night.|저는 매일 밤 뉴스를 봐요.
learn|배우다|I want to learn English.|영어를 배우고 싶어요.
teach|가르치다|She will teach me to drive.|그녀가 운전을 가르쳐 줄 거예요.
try|해 보다, 노력하다|You should try this cake.|이 케이크 먹어 봐요.
use|쓰다, 사용하다|Can I use your phone?|전화 좀 써도 될까요?
need|필요하다|I need more time.|시간이 더 필요해요.
keep|유지하다, 가지고 있다|You can keep it.|가져도 돼요.
put|놓다, 두다|Put it on the table.|탁자 위에 놓아요.
send|보내다|I will send you a photo.|사진 보내 줄게요.
show|보여 주다|Can you show me how?|어떻게 하는지 보여 줄래요?
meet up|만나서 놀다|Let's meet up this weekend.|이번 주말에 만나요.
pick up|데리러 가다, 줍다|I will pick up the kids.|제가 아이들을 데리러 갈게요.
turn on|켜다|Can you turn on the light?|불 좀 켜 줄래요?
turn off|끄다|Please turn off your phone.|휴대폰을 꺼 주세요.
look for|찾다 (찾는 중)|I will look for a new job.|새 일자리를 찾을 거예요.
get up|일어나다|I have to get up early.|일찍 일어나야 해요.`),
  deck('dnature', '자연과 동물', '🌿', 'A2', `
sun|해|The sun is so bright.|햇볕이 정말 밝아요.
moon|달 (하늘의)|The moon is full tonight.|오늘 밤은 보름달이에요.
star|별|I saw a shooting star.|별똥별을 봤어요.
sky|하늘|The sky is clear.|하늘이 맑아요.
cloud|구름|There is not a cloud in the sky.|하늘에 구름 한 점 없어요.
wind|바람|The wind is strong today.|오늘 바람이 세요.
snow|눈|The kids love snow.|아이들은 눈을 정말 좋아해요.
storm|폭풍|A storm is coming.|폭풍이 오고 있어요.
spring|봄|The park is lovely in spring.|봄에는 공원이 참 예뻐요.
summer|여름|Summer in Korea is humid.|한국의 여름은 습해요.
fall|가을, 떨어지다|The leaves change in fall.|가을에는 단풍이 들어요.|autumn
winter|겨울|Winter is my favorite season.|겨울은 제가 가장 좋아하는 계절이에요.
tree|나무|We sat under a tree.|우리는 나무 아래에 앉았어요.
flower|꽃|He gave me a flower.|그가 꽃을 줬어요.
dog|개|I walk my dog every day.|저는 매일 개를 산책시켜요.
cat|고양이|My cat sleeps all day.|제 고양이는 하루 종일 자요.
bird|새|A bird is singing outside.|밖에서 새가 노래해요.
horse|말 (동물)|Have you ever ridden a horse?|말 타 본 적 있어요?
sea|바다|The sea is calm today.|오늘 바다가 잔잔해요.
air|공기|I need some fresh air.|신선한 공기가 필요해요.`),
  deck('dstudy', '공부와 시험', '📚', 'A2', `
student|학생|I was a good student.|저는 모범생이었어요.
teacher|선생님|My teacher is from Canada.|제 선생님은 캐나다에서 오셨어요.
class|수업, 반|Class starts at nine.|수업은 아홉 시에 시작해요.
homework|숙제|Did you finish your homework?|숙제 다 했어요?
test|시험|I passed the test.|시험에 합격했어요.|exam
question|질문, 문제|That is a good question.|좋은 질문이에요.
word|낱말|What does this word mean?|이 낱말은 무슨 뜻이에요?
sentence|문장|Read the sentence out loud.|문장을 소리 내어 읽어요.
mean|뜻하다|What do you mean?|무슨 뜻이에요?
spell|철자를 말하다|How do you spell your name?|이름 철자가 어떻게 돼요?
practice|연습하다, 연습|You need to practice every day.|매일 연습해야 해요.
remember|기억하다|I remember her face.|그녀의 얼굴을 기억해요.
understand|이해하다|I do not understand.|이해가 안 돼요.
repeat|되풀이하다|Could you repeat that?|다시 말씀해 주시겠어요?
explain|설명하다|Let me explain.|제가 설명할게요.
language|언어|Korean is my first language.|한국어는 제 모국어예요.
grammar|문법|English grammar is hard.|영어 문법은 어려워요.
subject|과목, 주제|Math was my best subject.|수학은 제가 제일 잘하는 과목이었어요.
grade|성적, 학년|He got a good grade.|그는 좋은 성적을 받았어요.
graduate|졸업하다|I will graduate next year.|저는 내년에 졸업해요.`),
  deck('dwork', '일터', '🗂️', 'A2', `
job|직업, 일자리|I love my job.|저는 제 일이 정말 좋아요.
customer|고객|The customer is waiting.|고객이 기다리고 있어요.
project|프로젝트|The project is almost done.|프로젝트가 거의 끝났어요.
contract|계약서|Please sign the contract.|계약서에 서명해 주세요.
document|서류, 문서|I need to print this document.|이 문서를 인쇄해야 해요.
copy|복사하다, 사본|Can you copy this page?|이 쪽 좀 복사해 줄래요?
print|인쇄하다|I will print it for you.|제가 인쇄해 드릴게요.
attach|첨부하다|I forgot to attach the file.|파일 첨부를 깜빡했어요.
reply|답장하다|I will reply by tomorrow.|내일까지 답장할게요.
confirm|확인해 주다|Please confirm your booking.|예약을 확인해 주세요.
check|점검하다, 확인하다|Let me check the calendar.|달력을 확인해 볼게요.
prepare|준비하다|I have to prepare a speech.|발표를 준비해야 해요.
present|발표하다, 선물|I will present the results.|제가 결과를 발표할 거예요.
discuss|의논하다|Let's discuss it tomorrow.|내일 의논해요.
decide|결정하다|We need to decide today.|오늘 결정해야 해요.
suggest|제안하다|I suggest we take a break.|잠깐 쉬는 게 어때요?
goal|목표|My goal is to run a marathon.|제 목표는 마라톤을 뛰는 거예요.
result|결과|The result was a surprise.|결과가 뜻밖이었어요.
overtime|야근, 초과 근무|I worked overtime again.|또 야근했어요.
retire|은퇴하다|My father will retire soon.|아버지는 곧 은퇴하세요.`),
  deck('dmoney', '돈과 소비', '💳', 'B1', `
cash|현금|Do you take cash?|현금 받으세요?
coin|동전|I found a coin on the street.|길에서 동전을 주웠어요.
pay|돈을 내다|Can I pay by card?|카드로 내도 돼요?
cost|비용이 들다, 비용|How much does it cost?|얼마예요?
discount|할인|Is there a student discount?|학생 할인이 있어요?
sale|할인 판매|These shoes were on sale.|이 신발은 할인 중이었어요.
budget|예산|That is over our budget.|그건 우리 예산을 넘어요.
loan|대출|We took out a home loan.|우리는 주택 대출을 받았어요.
debt|빚|I paid off my debt.|빚을 다 갚았어요.
interest|이자, 관심|The interest rate went up.|금리가 올랐어요.
tax|세금|Does the price include tax?|세금이 포함된 가격이에요?
insurance|보험|Do you have travel insurance?|여행자 보험이 있어요?
lend|빌려주다|Can you lend me an umbrella?|우산 좀 빌려줄래요?
owe|빚지다, 줘야 하다|How much do I owe you?|제가 얼마 드리면 돼요?
earn|벌다|I want to earn more money.|돈을 더 벌고 싶어요.
waste|낭비하다, 낭비|Do not waste your money.|돈을 낭비하지 마세요.
worth|~의 가치가 있는|It is worth the price.|그 값을 해요.
afford|(살) 여유가 있다|I cannot afford a new car.|새 차를 살 여유가 없어요.
invest|투자하다|I want to invest in stocks.|주식에 투자하고 싶어요.
income|소득, 수입|My income changes every month.|제 수입은 매달 달라요.`),
  deck('dhealth', '병원과 건강', '🩺', 'B1', `
doctor|의사|You should see a doctor.|병원에 가 보는 게 좋겠어요.
nurse|간호사|The nurse checked my temperature.|간호사가 체온을 쟀어요.
dentist|치과 의사|I hate going to the dentist.|저는 치과 가는 게 정말 싫어요.
pain|통증|I have a pain in my chest.|가슴에 통증이 있어요.
cough|기침하다, 기침|I have a bad cough.|기침이 심해요.
dizzy|어지러운|I feel dizzy.|어지러워요.
injury|부상|He is back after his injury.|그는 부상에서 돌아왔어요.
blood|피|They took a blood test.|피 검사를 했어요.
pill|알약|Take one pill after meals.|식후에 한 알씩 드세요.
prescription|처방전|You need a prescription for this.|이건 처방전이 필요해요.
allergy|알레르기|I have a peanut allergy.|저는 땅콩 알레르기가 있어요.
symptom|증상|A fever is a common symptom.|열은 흔한 증상이에요.
treatment|치료|The treatment took a month.|치료에 한 달이 걸렸어요.
recover|회복하다|It took weeks to recover.|회복하는 데 몇 주 걸렸어요.
healthy|건강한|I try to eat healthy food.|건강한 음식을 먹으려고 해요.
diet|식단, 다이어트|I am on a diet.|저는 다이어트 중이에요.
weight|몸무게|I want to lose weight.|살을 빼고 싶어요.
breathe|숨 쉬다|Breathe in slowly.|천천히 숨을 들이쉬세요.
emergency|응급 상황|Call this number in an emergency.|응급 상황에는 이 번호로 전화하세요.
ambulance|구급차|Someone called an ambulance.|누가 구급차를 불렀어요.`),
  deck('dtravel', '여행 더하기', '🧳', 'B1', `
map|지도|Can you show me on the map?|지도에서 보여 줄래요?
abroad|해외로, 해외에서|I have never been abroad.|저는 해외에 나가 본 적이 없어요.
tourist|관광객|Is there a tourist office here?|여기 관광 안내소가 있어요?
guide|안내원, 안내하다|Our guide was excellent.|안내원이 아주 훌륭했어요.
souvenir|기념품|I bought a souvenir for you.|당신 주려고 기념품을 샀어요.
suitcase|여행 가방|My suitcase is too heavy.|여행 가방이 너무 무거워요.
pack|짐을 싸다|I still have to pack.|아직 짐을 싸야 해요.
book|예약하다, 책|I want to book a table.|자리를 예약하고 싶어요.
single|1인용의, 독신의|A single room, please.|1인실로 주세요.
lobby|로비|Let's meet in the lobby.|로비에서 만나요.
elevator|엘리베이터|The elevator is on your left.|엘리베이터는 왼쪽에 있어요.|lift
view|전망|We got a room with a view.|전망 좋은 방을 받았어요.
crowded|붐비는|The train was crowded.|기차가 붐볐어요.
local|현지의, 동네의|I want to try local food.|현지 음식을 먹어 보고 싶어요.
currency|통화, 화폐|What currency do they use?|거기서는 어떤 돈을 써요?
transfer|갈아타다, 옮기다|You need to transfer at City Hall.|시청에서 갈아타야 해요.
platform|승강장|Which platform is it?|몇 번 승강장이에요?
traffic|교통량, 차 막힘|Traffic is terrible today.|오늘 차가 너무 막혀요.
exit|출구|Take exit three.|3번 출구로 나가세요.
entrance|입구|I am at the main entrance.|저는 정문 입구에 있어요.`),
  deck('dtalk', '대화를 잇는 말', '🗣️', 'B1', `
because|왜냐하면, ~ 때문에|I stayed home because it rained.|비가 와서 집에 있었어요.
although|비록 ~지만|Although it was late, we kept talking.|늦었지만 우리는 계속 얘기했어요.
however|하지만, 그러나|It is small. However, it is cozy.|작아요. 하지만 아늑해요.
instead|대신에|Let's walk instead.|대신 걸어가요.
unless|~하지 않으면|I will go unless it rains.|비가 안 오면 갈 거예요.
while|~하는 동안|I read while I wait.|저는 기다리는 동안 책을 읽어요.
probably|아마 (거의 그럴 거라)|He is probably sleeping.|그는 아마 자고 있을 거예요.
definitely|분명히, 꼭|I will definitely come.|꼭 갈게요.
especially|특히|I love fruit, especially peaches.|과일을 정말 좋아해요, 특히 복숭아요.
almost|거의|Dinner is almost ready.|저녁이 거의 다 됐어요.
exactly|정확히, 맞아요|That is exactly what I want.|그게 정확히 제가 원하는 거예요.
finally|마침내|We finally found the house.|우리는 마침내 그 집을 찾았어요.
suddenly|갑자기|The lights suddenly went out.|갑자기 불이 나갔어요.
recently|최근에|I recently started yoga.|저는 최근에 요가를 시작했어요.
anyway|어쨌든|Anyway, thanks for calling.|어쨌든 전화해 줘서 고마워요.
otherwise|그렇지 않으면|Hurry, otherwise we will be late.|서둘러요, 안 그러면 늦어요.
besides|게다가|It is too far. Besides, I am tired.|너무 멀어요. 게다가 피곤해요.
in fact|사실은, 실제로|In fact, I have never tried it.|사실 한 번도 안 해 봤어요.
for example|예를 들어|I like spicy food, for example, kimchi.|매운 음식을 좋아해요, 예를 들어 김치요.
by the way|그런데 (말을 바꿀 때)|By the way, how is your mother?|그런데 어머니는 어떠세요?`),
  deck('dnews', '뉴스와 사회', '📰', 'B1', `
news|뉴스, 소식|I have good news.|좋은 소식이 있어요.
government|정부|The government changed the rule.|정부가 규칙을 바꿨어요.
law|법|It is against the law.|그건 법에 어긋나요.
rule|규칙|There is only one rule.|규칙은 하나뿐이에요.
crime|범죄|Crime is low in this area.|이 지역은 범죄가 적어요.
police|경찰|Someone called the police.|누가 경찰을 불렀어요.
accident|사고|There was an accident on the highway.|고속도로에서 사고가 있었어요.
fire|불, 화재|The fire started in the kitchen.|불은 부엌에서 시작됐어요.
economy|경제|The economy is getting better.|경제가 나아지고 있어요.
population|인구|The population is falling.|인구가 줄고 있어요.
environment|환경|We should protect the environment.|우리는 환경을 지켜야 해요.
pollution|오염|Air pollution is bad today.|오늘 대기 오염이 심해요.
recycle|재활용하다|We recycle paper and glass.|우리는 종이와 유리를 재활용해요.
society|사회|Our society is changing fast.|우리 사회는 빠르게 변하고 있어요.
culture|문화|I am curious about your culture.|당신의 문화가 궁금해요.
tradition|전통|It is a family tradition.|그건 집안 전통이에요.
election|선거|The election is next month.|선거가 다음 달이에요.
war|전쟁|My grandfather lived through the war.|할아버지는 전쟁을 겪으셨어요.
peace|평화|Everyone wants peace.|모두가 평화를 원해요.
increase|늘다, 증가|Prices will increase next year.|내년에 물가가 오를 거예요.`),
  deck('didea', '생각을 말하는 말', '💡', 'B1', `
believe|믿다|I do not believe it.|믿을 수가 없어요.
guess|추측하다|I guess you are right.|당신 말이 맞는 것 같네요.
hope|바라다|I hope you feel better.|몸이 나아지길 바라요.
expect|예상하다, 기대하다|I did not expect that.|그건 예상 못 했어요.
consider|고려하다|We should consider the cost.|비용을 고려해야 해요.
compare|비교하다|Compare the prices first.|먼저 가격을 비교해 봐요.
choose|고르다|It is hard to choose.|고르기 어려워요.
doubt|의심하다|I doubt he will come.|그가 올 것 같지 않아요.
notice|알아차리다|Did you notice the change?|바뀐 거 알아챘어요?
realize|깨닫다|I did not realize it was so late.|이렇게 늦은 줄 몰랐어요.
regret|후회하다|You will not regret it.|후회하지 않을 거예요.
avoid|피하다|I try to avoid sugar.|저는 설탕을 피하려고 해요.
allow|허락하다|They do not allow pets here.|여기는 반려동물이 안 돼요.
promise|약속하다|I promise I will call.|꼭 전화할게요, 약속해요.
opinion|의견|What is your opinion?|당신 의견은 어때요?
advice|조언|Can you give me some advice?|조언 좀 해 줄래요?
chance|기회, 가능성|Give me another chance.|한 번 더 기회를 줘요.
choice|선택|You made the right choice.|옳은 선택을 했어요.
success|성공|The event was a success.|행사는 성공적이었어요.
effort|노력|Thank you for your effort.|애써 줘서 고마워요.`),
];
