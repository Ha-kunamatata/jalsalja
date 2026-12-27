// 구동사 160개와 중급 단어장 (잘살자가 직접 쓴 것)
//  한 줄에 하나: 영어 | 뜻 | 예문 | 예문 뜻. 예문의 [ ] 는 채워 넣을 곳이다 (모양이 바뀌거나 떨어져도 그대로 적는다)
import { deck, tip, type Deck } from './parse';
import type { Tip } from './content';

export const PHRASAL: Deck[] = [
  deck('pvday', '하루 일과', '🌤️', 'A2', `
put on|입다, 쓰다|[Put on] a jacket. It is cold.|재킷 입어요. 추워요.
take off|벗다|Please [take off] your shoes here.|여기서 신발을 벗어 주세요.
clean up|깨끗이 치우다|I [cleaned up] the kitchen after dinner.|저녁 먹고 부엌을 치웠어요.
throw away|버리다|Don't [throw away] that box yet.|그 상자는 아직 버리지 마요.
run out of|다 떨어지다|We [ran out of] milk this morning.|오늘 아침에 우유가 다 떨어졌어요.
head out|나가다, 출발하다|I am about to [head out].|막 나가려던 참이에요.
sleep in|늦잠 자다|I usually [sleep in] on Sundays.|일요일에는 보통 늦잠을 자요.
stay up|안 자고 깨어 있다|I [stayed up] until two last night.|어젯밤 두 시까지 안 잤어요.
work out|운동하다|She [works out] three times a week.|그녀는 일주일에 세 번 운동해요.
wind down|긴장을 풀고 쉬다|I read a little to [wind down].|긴장을 풀려고 책을 조금 읽어요.
heat up|데우다|Can you [heat up] the soup?|국 좀 데워 줄래요?
doze off|깜빡 졸다|I [dozed off] on the subway.|지하철에서 깜빡 졸았어요.
drop off|내려 주다, 맡기다|I [drop] my son [off] at school every day.|매일 아들을 학교에 내려 줘요.
get back|돌아오다|What time did you [get back]?|몇 시에 돌아왔어요?
put away|제자리에 치우다|[Put] your phone [away] and go to bed.|휴대폰 치우고 자요.
hang up|걸다, 전화를 끊다|Please [hang up] your coat.|코트를 걸어 주세요.
warm up|몸을 풀다|Always [warm up] before you run.|뛰기 전에 꼭 몸을 풀어요.
turn up|소리를 키우다|Can you [turn up] the volume?|소리 좀 키워 줄래요?
turn down|소리를 줄이다, 거절하다|Please [turn] the music [down].|음악 소리 좀 줄여 주세요.
eat out|외식하다|We [ate out] twice this week.|이번 주에 두 번 외식했어요.`),
  deck('pvtrip', '이동과 여행', '🧳', 'A2', `
check in|체크인하다|You can [check in] after three.|세 시 이후에 체크인할 수 있어요.
check out|체크아웃하다|We have to [check out] by eleven.|열한 시까지 체크아웃해야 해요.
get on|타다|We [got on] the wrong train.|우리 기차를 잘못 탔어요.
get off|내리다|You should [get off] at the next stop.|다음 정류장에서 내리세요.
set off|길을 떠나다|We [set off] before sunrise.|우리는 해 뜨기 전에 출발했어요.
see off|배웅하다|My parents came to [see] me [off].|부모님이 저를 배웅하러 오셨어요.
stop by|잠깐 들르다|I will [stop by] your office later.|이따 사무실에 잠깐 들를게요.
get around|돌아다니다|What is the best way to [get around]?|돌아다니기에 제일 좋은 방법이 뭐예요?
get away|쉬러 떠나다|I need to [get away] for a few days.|며칠 어디 좀 떠나 있어야겠어요.
pull over|차를 길가에 세우다|Can you [pull over] here?|여기 좀 세워 주실래요?
fill up|가득 채우다|We need to [fill up] the tank.|기름을 가득 채워야 해요.
speed up|속도를 내다|We need to [speed up] a little.|우리 속도를 좀 내야 해요.
slow down|속도를 줄이다|[Slow down]. There is a school nearby.|속도 줄여요. 근처에 학교가 있어요.
turn around|돌아서다, 차를 돌리다|We missed it. Let's [turn around].|지나쳤어요. 차 돌려요.
hold up|지체시키다|Sorry, I was [held up] in traffic.|미안해요, 차가 막혀서 늦었어요.
end up|결국 ~하게 되다|We [ended up] staying another night.|결국 하룻밤 더 묵게 됐어요.
look around|둘러보다|I am just [looking around], thanks.|그냥 둘러보는 중이에요, 고마워요.
show up|나타나다|He [showed up] an hour late.|그는 한 시간 늦게 나타났어요.
look forward to|기대하다|I am [looking forward to] the trip.|여행이 정말 기대돼요.
take in|풍경을 감상하다|We stopped to [take in] the view.|잠깐 멈춰서 경치를 감상했어요.`),
  deck('pvpeople', '사람과 관계', '🤝', 'B1', `
get along|사이좋게 지내다|I [get along] with my coworkers.|저는 동료들과 잘 지내요.
hang out|어울려 놀다|We used to [hang out] every weekend.|우리는 주말마다 어울려 놀았어요.
break up|헤어지다|They [broke up] last month.|그들은 지난달에 헤어졌어요.
make up|화해하다|They fight, but they always [make up].|싸워도 늘 화해해요.
fall out|사이가 틀어지다|She [fell out] with her sister over money.|그녀는 돈 때문에 언니와 틀어졌어요.
look up to|존경하다|I have always [looked up to] my father.|저는 늘 아버지를 존경해 왔어요.
look down on|깔보다|Don't [look down on] people.|사람을 깔보지 마요.
count on|믿고 의지하다|You can always [count on] me.|언제든 저를 믿어도 돼요.
let down|실망시키다|I don't want to [let] you [down].|실망시키고 싶지 않아요.
stand up for|편들어 지키다|Thank you for [standing up for] me.|제 편을 들어 줘서 고마워요.
run into|우연히 마주치다|I [ran into] my old teacher today.|오늘 옛 선생님과 우연히 마주쳤어요.
put up with|참고 견디다|I can't [put up with] the noise.|그 소음은 못 참겠어요.
cheer up|기운 내다|[Cheer up]! It is not your fault.|기운 내요! 당신 잘못이 아니에요.
settle down|자리 잡고 살다|They want to [settle down] in Busan.|그들은 부산에 자리 잡고 싶어 해요.
get over|극복하다, 잊다|It took me months to [get over] him.|그를 잊는 데 몇 달 걸렸어요.
open up|마음을 털어놓다|He rarely [opens up] about his feelings.|그는 좀처럼 속마음을 털어놓지 않아요.
reach out|먼저 연락하다|[Reach out] if you need anything.|필요한 게 있으면 연락 줘요.
ask out|데이트를 신청하다|Did he finally [ask] you [out]?|그 사람이 드디어 데이트 신청했어요?
grow apart|서서히 멀어지다|We just [grew apart] over the years.|세월이 지나며 그냥 멀어졌어요.
take after|닮다|Everyone says I [take after] my mother.|다들 제가 엄마를 닮았대요.`),
  deck('pvtalk', '대화와 소통', '🗨️', 'B1', `
speak up|크게 말하다, 목소리를 내다|Could you [speak up] a little?|조금만 크게 말해 주실래요?
bring up|이야기를 꺼내다|She [brought up] a good point.|그녀가 좋은 점을 꺼냈어요.
point out|짚어 주다|Thanks for [pointing] that [out].|짚어 줘서 고마워요.
cut in|말을 끊고 끼어들다|Sorry to [cut in], but we are out of time.|끼어들어 미안한데, 시간이 다 됐어요.
hold on|잠깐 기다리다|[Hold on], I will check for you.|잠깐만요, 확인해 드릴게요.
go on|계속하다|Please [go on]. I am listening.|계속 말해요. 듣고 있어요.
get across|뜻을 전달하다|It is hard to [get] my idea [across].|제 생각을 전달하기가 어려워요.
talk into|설득해서 하게 하다|He [talked] me [into] joining the gym.|그가 설득해서 헬스장에 등록했어요.
talk out of|설득해서 그만두게 하다|She [talked] him [out of] quitting.|그녀가 그를 말려서 그만두지 않게 했어요.
back up|말을 뒷받침하다, 백업하다|Do you have data to [back] that [up]?|그걸 뒷받침할 자료가 있어요?
hear out|끝까지 들어 주다|Just [hear] me [out], please.|일단 끝까지 들어 줘요.
get to|요점에 이르다|Let me [get to] the point.|본론부터 말할게요.
leave out|빼놓다|You [left out] the most important part.|제일 중요한 부분을 빼놓았어요.
go over|검토하다|Let's [go over] the plan one more time.|계획을 한 번 더 검토해요.
spell out|자세히 설명하다|Do I have to [spell] it [out] for you?|꼭 하나하나 설명해야 해요?
blurt out|불쑥 말해 버리다|He [blurted out] the secret.|그가 비밀을 불쑥 말해 버렸어요.
call back|다시 전화하다|Can I [call] you [back] in ten minutes?|십 분 뒤에 다시 전화해도 돼요?
make out|알아듣다, 알아보다|I couldn't [make out] what he said.|그가 뭐라는지 못 알아들었어요.
sum up|요약하다|Let me [sum up] what we decided.|우리가 정한 걸 요약할게요.
play down|대수롭지 않게 말하다|He tried to [play down] the problem.|그는 문제를 별거 아닌 듯 말하려 했어요.`),
  deck('pvwork', '회사에서', '🏢', 'B1', `
set up|준비하다, 설치하다|Can you [set up] a meeting for Friday?|금요일에 회의를 잡아 줄래요?
put off|미루다|Stop [putting off] the hard part.|어려운 부분을 그만 미뤄요.
call off|취소하다|They [called off] the event because of rain.|비 때문에 행사를 취소했어요.
follow up|후속으로 챙기다|I will [follow up] with an email.|제가 이메일로 다시 챙길게요.
carry out|실행하다|We [carried out] the plan in two weeks.|우리는 이 주 만에 계획을 실행했어요.
hand in|제출하다|I [handed in] my report yesterday.|어제 보고서를 제출했어요.
take on|일을 맡다|I can't [take on] any more work.|일을 더는 못 맡아요.
take over|넘겨받다|Who will [take over] your project?|당신 프로젝트는 누가 넘겨받아요?
fill in for|대신 일해 주다|Can you [fill in for] me tomorrow?|내일 저 대신 일해 줄 수 있어요?
catch up on|밀린 것을 따라잡다|I need to [catch up on] my emails.|밀린 이메일을 봐야 해요.
wrap up|마무리하다|Let's [wrap up] and go home.|마무리하고 집에 가요.
come up with|생각해 내다|She [came up with] a great idea.|그녀가 좋은 생각을 해냈어요.
figure out|알아내다|I can't [figure out] this error.|이 오류를 도저히 모르겠어요.
look into|조사하다|We will [look into] it right away.|바로 알아보겠습니다.
step down|자리에서 물러나다|The CEO [stepped down] last year.|그 대표는 작년에 물러났어요.
lay off|정리 해고하다|They [laid off] fifty people.|그 회사는 쉰 명을 해고했어요.
get ahead|앞서 나가다|He works hard to [get ahead].|그는 앞서 나가려고 열심히 일해요.
fall behind|뒤처지다|We are [falling behind] schedule.|우리 일정이 뒤처지고 있어요.
sign up for|신청하다|I [signed up for] an online course.|온라인 강의를 신청했어요.
burn out|지쳐 버리다|Take a break before you [burn out].|지쳐 버리기 전에 쉬어요.`),
  deck('pvmoney', '돈과 쇼핑', '🪙', 'B1', `
save up|돈을 모으다|I am [saving up] for a new laptop.|새 노트북을 사려고 돈을 모으고 있어요.
pay off|다 갚다|We finally [paid off] our loan.|드디어 대출을 다 갚았어요.
pay back|갚다, 돌려주다|I will [pay] you [back] on Friday.|금요일에 갚을게요.
cut back on|줄이다|I am trying to [cut back on] coffee.|커피를 줄이려고 해요.
get by|그럭저럭 살아가다|It is hard to [get by] on one salary.|월급 하나로 살아가기 힘들어요.
live on|~로 먹고살다|They [live on] his income alone.|그들은 그의 수입만으로 살아요.
set aside|따로 떼어 두다|I [set aside] some money every month.|매달 돈을 조금씩 따로 떼어 둬요.
rip off|바가지 씌우다|I think we got [ripped off].|우리 바가지 쓴 것 같아요.
shop around|여러 곳을 비교하다|[Shop around] before you buy a car.|차를 사기 전에 여러 곳을 비교해 봐요.
splurge on|큰맘 먹고 쓰다|I [splurged on] a nice dinner.|큰맘 먹고 좋은 저녁을 먹었어요.
take back|반품하다|I had to [take] the shoes [back].|신발을 반품해야 했어요.
sell out|매진되다|The tickets [sold out] in five minutes.|표가 오 분 만에 매진됐어요.
stock up on|쟁여 두다|Let's [stock up on] water before the trip.|여행 전에 물을 쟁여 둬요.
chip in|돈을 보태다|Everyone [chipped in] for the gift.|선물 사는 데 모두 돈을 보탰어요.
add up|쌓여서 커지다|Small expenses [add up] quickly.|작은 지출도 금방 쌓여요.
go up|오르다|Prices keep [going up].|물가가 계속 올라요.
go down|내리다|I will wait until the price [goes down].|가격이 내릴 때까지 기다릴래요.
dip into|모아 둔 돈을 꺼내 쓰다|We had to [dip into] our savings.|저축해 둔 돈을 꺼내 써야 했어요.
come into|재산을 물려받다|She [came into] some money last year.|그녀는 작년에 재산을 좀 물려받았어요.
fork out|아까운 큰돈을 내다|I had to [fork out] a lot for repairs.|수리비로 큰돈을 내야 했어요.`),
  deck('pvfix', '문제와 해결', '🛠️', 'B2', `
break down|고장 나다|My car [broke down] on the highway.|고속도로에서 차가 고장 났어요.
deal with|처리하다|I will [deal with] it tomorrow.|그건 내일 처리할게요.
give up|포기하다|Don't [give up] so easily.|그렇게 쉽게 포기하지 마요.
find out|알게 되다|How did you [find out]?|어떻게 알게 됐어요?
sort out|정리해 해결하다|We need to [sort out] this mess.|이 엉망인 상황을 정리해야 해요.
mess up|망치다|I really [messed up] this time.|이번엔 제가 정말 망쳤어요.
go off|울리다|My alarm didn't [go off].|알람이 안 울렸어요.
cut off|끊기다|We got [cut off] in the middle of the call.|통화 중간에 끊겼어요.
fall apart|무너지다, 망가지다|My old bag is [falling apart].|오래된 가방이 다 망가져 가요.
mix up|헷갈리다|I always [mix up] their names.|늘 그 둘의 이름을 헷갈려요.
clear up|오해를 풀다|I want to [clear up] a misunderstanding.|오해를 풀고 싶어요.
shut down|전원이 꺼지다|My computer suddenly [shut down].|컴퓨터가 갑자기 꺼졌어요.
start over|처음부터 다시 하다|I lost the file and had to [start over].|파일이 날아가서 처음부터 다시 해야 했어요.
turn out|알고 보니 ~이다|It [turned out] to be a simple mistake.|알고 보니 단순한 실수였어요.
come down to|결국 ~에 달려 있다|It all [comes down to] money.|결국은 다 돈 문제예요.
get through|힘든 시기를 넘기다|We will [get through] this together.|우리 같이 이겨 낼 거예요.
look out for|조심하고 살피다|[Look out for] fake emails.|가짜 이메일을 조심하세요.
make up for|만회하다|How can I [make up for] my mistake?|제 실수를 어떻게 만회할 수 있을까요?
rule out|가능성을 빼다|We can't [rule out] a technical problem.|기술 문제일 가능성을 빼놓을 수 없어요.
back out|하기로 한 일에서 빠지다|He [backed out] at the last minute.|그는 막판에 빠졌어요.`),
  deck('pvmind', '생각과 결심', '🧠', 'B2', `
think over|곰곰이 생각하다|Let me [think] it [over] tonight.|오늘 밤에 곰곰이 생각해 볼게요.
stick to|끝까지 지키다|Try to [stick to] your budget.|정한 예산을 지켜 보세요.
give in|굴복하다, 져 주다|I finally [gave in] and bought it.|결국 못 이기고 샀어요.
take up|취미를 시작하다|I [took up] running last spring.|작년 봄에 달리기를 시작했어요.
try out|시험 삼아 써 보다|Do you want to [try out] the new app?|새 앱 한번 써 볼래요?
come across|우연히 발견하다|I [came across] an old photo.|옛날 사진을 우연히 발견했어요.
stand out|눈에 띄다|Her work really [stands out].|그녀의 작업물은 정말 눈에 띄어요.
miss out on|좋은 것을 놓치다|Don't [miss out on] this chance.|이 기회를 놓치지 마요.
live up to|기대에 부응하다|The movie didn't [live up to] my expectations.|영화가 기대에 못 미쳤어요.
let go of|놓아주다, 미련을 버리다|It is time to [let go of] the past.|이제 과거를 놓아줄 때예요.
hold back|참다, 망설이다|I couldn't [hold back] my tears.|눈물을 참을 수 없었어요.
go through|겪다|She is [going through] a hard time.|그녀는 힘든 시기를 겪고 있어요.
keep up with|뒤처지지 않고 따라가다|I can't [keep up with] the news.|뉴스를 다 따라갈 수가 없어요.
work on|노력해서 고쳐 가다|I am [working on] my pronunciation.|발음을 고치려고 노력하고 있어요.
take for granted|당연하게 여기다|We [take] clean water [for granted].|우리는 깨끗한 물을 당연하게 여겨요.
get used to|익숙해지다|You will [get used to] it soon.|곧 익숙해질 거예요.
feel up to|할 기운이 나다|I don't [feel up to] going out.|나갈 기운이 없어요.
fall for|속아 넘어가다, 반하다|I can't believe I [fell for] that.|제가 거기에 속다니 믿을 수 없어요.
grow on|점점 마음에 들다|This song is [growing on] me.|이 노래가 점점 마음에 들어요.
aim for|목표로 삼다|Let's [aim for] a finish date in June.|유월에 끝내는 걸 목표로 해요.`),
];

export const B2_DECKS: Deck[] = [
  deck('dbiz', '업무와 협상', '📊', 'B2', `
deliverable|제출할 결과물|What is the main [deliverable] for this phase?|이번 단계의 주요 결과물이 뭐예요?
priority|우선순위|Safety is our top [priority].|안전이 저희의 최우선이에요.
feedback|의견, 피드백|I would appreciate your [feedback].|의견 주시면 감사하겠습니다.
negotiate|협상하다|We managed to [negotiate] a better price.|더 좋은 가격으로 협상해 냈어요.
compromise|타협, 절충안|Both sides reached a [compromise].|양쪽이 절충안에 이르렀어요.
proposal|제안서|I will send the [proposal] by noon.|정오까지 제안서를 보낼게요.
approve|승인하다|Has the manager [approved] it yet?|매니저가 승인했어요?
efficient|효율적인|We need a more [efficient] process.|더 효율적인 절차가 필요해요.
revenue|매출|Our [revenue] grew by ten percent.|매출이 십 퍼센트 늘었어요.
estimate|견적, 어림하다|Could you give us a rough [estimate]?|대략적인 견적을 주실 수 있나요?
assign|일을 배정하다|I was [assigned] to a new team.|저는 새 팀에 배정됐어요.
delegate|일을 나눠 맡기다|Good leaders know how to [delegate].|좋은 리더는 일을 나눠 맡길 줄 알아요.
milestone|중요한 중간 목표|We hit a big [milestone] this week.|이번 주에 큰 중간 목표를 이뤘어요.
flexible|유연한|My working hours are quite [flexible].|제 근무 시간은 꽤 유연해요.
promote|승진시키다, 홍보하다|She was [promoted] to team leader.|그녀는 팀장으로 승진했어요.
resign|사직하다|He [resigned] for personal reasons.|그는 개인 사정으로 사직했어요.
reliable|믿을 만한|We are looking for a [reliable] partner.|믿을 만한 협력사를 찾고 있어요.
clarify|분명히 하다|Could you [clarify] what you mean?|무슨 뜻인지 분명히 말해 주시겠어요?
postpone|뒤로 미루다|The launch was [postponed] until May.|출시가 오월로 미뤄졌어요.
expertise|전문 지식|We need someone with legal [expertise].|법률 전문 지식이 있는 사람이 필요해요.`),
  deck('dlogic', '의견과 논리', '⚖️', 'B2', `
argue|주장하다|Some people [argue] that it is too risky.|너무 위험하다고 주장하는 사람도 있어요.
evidence|증거, 근거|There is no [evidence] to support that.|그걸 뒷받침할 근거가 없어요.
assume|당연히 그렇다고 여기다|I [assumed] you already knew.|이미 아는 줄 알았어요.
convince|납득시키다|You don't have to [convince] me.|저를 설득하지 않아도 돼요.
obvious|뻔한, 분명한|The answer is not that [obvious].|답이 그렇게 뻔하지 않아요.
controversial|논란이 많은|It is a [controversial] topic.|그건 논란이 많은 주제예요.
perspective|관점|Try to see it from her [perspective].|그녀의 관점에서 보려고 해 봐요.
misunderstand|오해하다|I think you [misunderstood] me.|제 말을 오해하신 것 같아요.
nevertheless|그럼에도 불구하고|It was risky. [Nevertheless], we tried.|위험했어요. 그럼에도 우리는 해 봤어요.
whereas|반면에|I like mornings, [whereas] he likes nights.|저는 아침이 좋은 반면 그는 밤을 좋아해요.
consequently|그 결과|He missed the deadline and [consequently] lost the deal.|그는 마감을 놓쳤고 그 결과 계약을 잃었어요.
tend to|~하는 경향이 있다|I [tend to] worry too much.|저는 걱정을 너무 많이 하는 편이에요.
be supposed to|~하기로 되어 있다|You [were supposed to] call me.|저한테 전화하기로 했잖아요.
make sense|말이 되다|That doesn't [make sense] to me.|저는 그게 이해가 안 돼요.
point of view|견해|From my [point of view], it is fair.|제 견해로는 공정해요.
to some extent|어느 정도는|I agree with you [to some extent].|어느 정도는 동의해요.
in the long run|길게 보면|It will save money [in the long run].|길게 보면 돈을 아낄 거예요.
on the other hand|다른 한편으로는|[On the other hand], it is cheaper.|다른 한편으로는 더 싸요.
no matter what|무슨 일이 있어도|I will support you [no matter what].|무슨 일이 있어도 응원할게요.
as far as I know|제가 알기로는|[As far as I know], he still works there.|제가 알기로 그는 아직 거기서 일해요.`),
  deck('didiom', '원어민이 쓰는 표현', '🎭', 'B2', `
piece of cake|식은 죽 먹기|The test was a [piece of cake].|시험은 식은 죽 먹기였어요.
under the weather|몸이 좀 안 좋은|I am feeling a bit [under the weather].|몸이 좀 안 좋아요.
call it a day|오늘은 여기까지 하다|Let's [call it a day].|오늘은 여기까지 해요.
on the same page|생각이 같은|I want to make sure we are [on the same page].|우리 생각이 같은지 확인하고 싶어요.
cost an arm and a leg|엄청나게 비싸다|That watch [cost an arm and a leg].|그 시계 엄청나게 비쌌어요.
once in a blue moon|아주 드물게|I eat fast food [once in a blue moon].|패스트푸드는 아주 가끔 먹어요.
hit the road|길을 나서다|It is late. We should [hit the road].|늦었어요. 이제 가야겠어요.
break the ice|어색함을 깨다|He told a joke to [break the ice].|그는 어색함을 깨려고 농담을 했어요.
get cold feet|막판에 겁먹다|I [got cold feet] before the interview.|면접 직전에 겁이 났어요.
bite the bullet|이를 악물고 하다|I [bit the bullet] and saw the dentist.|이를 악물고 치과에 갔어요.
out of the blue|느닷없이|She called me [out of the blue].|그녀가 느닷없이 전화했어요.
rule of thumb|경험에서 나온 기준|As a [rule of thumb], save ten percent.|대략 십 퍼센트를 저축하는 게 기준이에요.
cut corners|대충 하다|Don't [cut corners] on safety.|안전에서는 대충 하면 안 돼요.
go the extra mile|한층 더 애쓰다|She always [goes the extra mile].|그녀는 늘 한층 더 애써요.
in a nutshell|한마디로|[In a nutshell], we need more time.|한마디로 시간이 더 필요해요.
keep an eye on|지켜보다|Can you [keep an eye on] my bag?|제 가방 좀 봐 주실래요?
play it by ear|상황 봐서 정하다|Let's just [play it by ear].|그냥 상황 봐서 정해요.
ring a bell|어디서 들어 본 듯하다|Does that name [ring a bell]?|그 이름 들어 본 것 같아요?
the last straw|더는 못 참을 마지막 한 방|That was [the last straw] for me.|저는 거기서 더는 못 참았어요.
up in the air|아직 정해지지 않은|Our plans are still [up in the air].|우리 계획은 아직 정해지지 않았어요.`),
  deck('dtrait', '성격과 감정 깊이 말하기', '🪞', 'B2', `
ambitious|야심 있는|She is young and [ambitious].|그녀는 젊고 야심이 있어요.
stubborn|고집 센|My father can be really [stubborn].|아버지는 정말 고집이 세실 때가 있어요.
considerate|배려심 있는|That was very [considerate] of you.|정말 배려심이 깊으시네요.
outgoing|사교적인|He is more [outgoing] than I am.|그는 저보다 사교적이에요.
reserved|말수가 적고 차분한|She seems [reserved] at first.|그녀는 처음엔 말수가 적어 보여요.
sensitive|예민한, 섬세한|I am [sensitive] to noise.|저는 소음에 예민해요.
overwhelmed|벅차서 어쩔 줄 모르는|I feel [overwhelmed] with work.|일이 너무 많아 벅차요.
frustrated|뜻대로 안 돼 답답한|I got [frustrated] and gave up.|답답해서 포기했어요.
anxious|불안한|I feel [anxious] before every flight.|비행기 타기 전마다 불안해요.
relieved|안도한|I was [relieved] to hear the news.|그 소식을 듣고 마음이 놓였어요.
exhausted|완전히 지친|I was [exhausted] after the hike.|등산하고 완전히 지쳤어요.
motivated|의욕이 있는|It is hard to stay [motivated].|의욕을 유지하기 어려워요.
confident|자신 있는|She sounded [confident] in the meeting.|그녀는 회의에서 자신 있어 보였어요.
awkward|어색한|There was an [awkward] silence.|어색한 침묵이 흘렀어요.
touched|감동받은|I was really [touched] by your letter.|편지에 정말 감동받았어요.
guilty|죄책감이 드는|I feel [guilty] about skipping the gym.|헬스장을 빠져서 죄책감이 들어요.
curious|궁금한|I am [curious] about your job.|하시는 일이 궁금해요.
indifferent|무관심한|He seemed [indifferent] to the result.|그는 결과에 무관심해 보였어요.
sympathetic|공감해 주는|My boss was very [sympathetic].|상사가 아주 많이 공감해 줬어요.
down-to-earth|소탈한|She is famous but [down-to-earth].|그녀는 유명하지만 소탈해요.`),
];

/** 묶음 첫머리에 보여 주는, 짧은 말(up, out, off)이 가진 느낌 */
export const DECK_TIPS: Record<string, Tip> = {
  pvday: tip('구동사는 느낌으로', '동사에 on, off, up 같은 짧은 말이 붙어 새 뜻이 되는 게 구동사예요. on은 붙는 느낌, off는 떨어지는 느낌이라 put on은 몸에 붙여 입고, take off는 떼어 벗어요.', 'Put on your hat.|모자를 써요.', 'Take off your hat.|모자를 벗어요.'),
  pvtrip: tip('get on일까, get in일까', '버스, 기차처럼 서서 걸어 들어가면 get on, 승용차처럼 몸을 넣으면 get in이에요. 내릴 때도 get off와 get out으로 달라요.', 'Get on the bus.|버스에 타요.', 'Get in the car.|차에 타요.'),
  pvpeople: tip('up은 채워지고 완성되는 느낌', 'up은 위로 차오르는 느낌이에요. cheer up은 기분이 차오르고, make up은 틀어진 사이를 채워 화해해요. break up은 완전히 끝난다는 느낌으로 써요.', 'They made up last night.|그들은 어젯밤에 화해했어요.', 'Cheer up!|기운 내요!'),
  pvtalk: tip('it, him은 가운데로', '떨어질 수 있는 구동사에 it, him 같은 말이 오면 꼭 가운데에 넣어요. point out it은 틀리고 point it out이 맞아요.', 'She pointed it out.|그녀가 그걸 짚어 줬어요.', 'Please hear him out.|그의 말을 끝까지 들어 줘요.'),
  pvwork: tip('out은 끝까지, 밖으로', 'out은 안에 있던 게 밖으로 드러나는 느낌이에요. figure out은 답을 끌어내고, carry out은 계획을 밖으로 꺼내 실행해요.', 'I figured it out.|제가 알아냈어요.', 'We carried it out.|우리가 그걸 실행했어요.'),
  pvmoney: tip('back은 되돌아오는 느낌', 'back은 원래 자리로 돌아오는 느낌이에요. pay back은 빌린 돈이 돌아가고, take back은 산 물건이 가게로 돌아가요.', 'Pay me back later.|나중에 갚아요.', 'I took it back.|그거 반품했어요.'),
  pvfix: tip('down은 멈추고 줄어드는 느낌', 'down은 아래로 내려가 멈추는 느낌이에요. break down은 기계가 주저앉고, shut down은 전원이 완전히 꺼져요.', 'The bus broke down.|버스가 고장 났어요.', 'Shut it down.|그거 꺼요.'),
  pvmind: tip('세 낱말도 한 덩어리', 'live up to, miss out on처럼 짧은 말이 둘 붙는 구동사도 있어요. 하나하나 뜻을 따지지 말고 한 덩어리로 소리 내 외워요.', 'You will not miss out on it.|그걸 놓치지 않을 거예요.', 'I will live up to it.|거기에 부응할게요.'),
};
