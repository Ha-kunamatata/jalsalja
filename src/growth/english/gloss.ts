// 문장 속 낱말을 누르면 보여 줄 짧은 뜻. 배운 단어 목록에 자주 쓰는 말과 불규칙 변화를 더했다
import { allWords } from './content';

const COMMON = `i 나는|you 당신|he 그는|she 그녀는|we 우리는|they 그들은|it 그것|my 나의|your 당신의|his 그의|her 그녀의, 그녀를|our 우리의|me 나를|him 그를|us 우리를|them 그들을|mine 내 것
am ~이다|is ~이다, ~에 있다|are ~이다, ~에 있다|do 하다|have 가지다|has 가지다|can ~할 수 있다|could ~할 수 있을까요|will ~할 것이다|would ~하고 싶다, ~하겠다|should ~하는 게 좋다|must ~해야 한다|not ~않다|get 얻다, 되다
this 이것|that 저것, 그것|these 이것들|those 저것들|here 여기|there 거기|what 무엇|who 누구|where 어디|when 언제|why 왜|how 어떻게|which 어느
in ~안에|on ~위에, ~에|at ~에|to ~로, ~에게|for ~을 위해, ~동안|from ~에서|with ~와 함께|about ~에 대해, 약|by ~까지, ~로|of ~의|over ~너머, ~위에|under ~아래에|until ~까지|since ~부터|off 떨어져, 꺼진|out 밖으로|up 위로|down 아래로
and 그리고|or 또는|but 하지만|so 그래서, 정말|if 만약|than ~보다|then 그다음에|too 너무, ~도|very 아주|really 정말|just 그냥, 막|also ~도 또한|only 오직|still 아직도|yet 아직|even ~조차|much 많이|many 많은|more 더|most 가장|some 조금, 몇몇|any 어떤, 아무|all 모든|every 매, 모든|another 또 하나의|other 다른|little 조금, 작은|few 몇 안 되는|lot 많음|bit 조금
one 하나|two 둘|three 셋|four 넷|five 다섯|six 여섯|seven 일곱|eight 여덟|nine 아홉|ten 열|first 첫 번째|second 두 번째|last 지난, 마지막|next 다음|half 반|thirty 서른|twenty 스물|forty 마흔
yes 네|no 아니요|okay 좋아요|sure 물론이죠|great 아주 좋은|good 좋은|bad 나쁜|better 더 나은|best 가장 좋은|fine 괜찮은|free 한가한, 무료인|ready 준비된|right 오른쪽, 맞는|wrong 잘못된|same 같은|different 다른|true 맞는, 사실인|sold 팔린
day 날|night 밤|noon 정오|saturday 토요일|sunday 일요일|monday 월요일|friday 금요일|thursday 목요일|september 구월|thing 것|place 장소, 집|people 사람들|man 남자|son 아들|daughter 딸|baby 아기|room 방|car 차|tea 차|coffee 커피|phone 전화|idea 생각|party 파티|shirt 셔츠|front 앞|side 쪽|end 끝|numbers 숫자들
like 좋아하다, ~처럼|love 정말 좋아하다|look 보다, ~해 보이다|feel 느끼다|talk 얘기하다|say 말하다|let ~하게 하다|let's ~하자|live 살다|run 달리다|walk 걷다|drive 운전하다|turn 돌다|play 놀다, 연주하다|work 일하다, 작동하다|move 옮기다, 이사하다|welcome 환영해요|excuse 실례하다|worry 걱정하다|thanks 고마워요|finish 끝내다|bring 가져오다|need 필요하다|seem ~인 것 같다|include 포함하다|costs 비용이 들다|dollars 달러|usually 보통|especially 특히|together 함께|straight 곧장|medium 중간|curry 카레|test 시험|popular 인기 있는|express 빠른우편|regular 일반의|router 공유기|hotspot 핫스팟|season 계절|expensive 비싼|cooler 더 시원한|cheaper 더 싼|faster 더 빠른|totally 완전히|planning 계획 세우기|marketing 마케팅|teamwork 협업|wallet 지갑|wrong 잘못된|passport 여권|checkout 퇴실|purpose 목적|lamp 램프|restart 다시 켜다|file 파일|numbers 숫자들
hi 안녕하세요|oh 아|the 그|a 하나의, 어떤|thank 고마워하다|cute 귀여운|latte 라테|americano 아메리카노|amazing 놀라운|toast 토스트|anything 무엇이든|something 무언가|someone 누군가|course (of course) 물론|fitting (fitting room) 탈의실|may ~해도 될까요|perfect 완벽한|sore 아픈, 쑤시는|throat 목구멍|mess 엉망|history 역사|around ~쯤, 주위에|tomato 토마토|pasta 파스타|afraid 유감스럽게도, 무서운|mail 우편|central 중앙의|yourself 당신 자신|internet 인터넷|awake 깨어 있는|waken 깨다, 일어나다|shower 샤워|tv 텔레비전|recommend 추천하다|jacket 재킷|smaller 더 작은|terrible 끔찍한|nearest 가장 가까운|gym 헬스장|outside 밖에|apartment 아파트|guitar 기타|sound 들리다, 소리|fun 재미있는|ever 한 번이라도|into ~안으로|pieces 조각들|noodle 면|food 음식|conditioner (air conditioner) 에어컨|trouble 불편, 문제|fill (fill out) 작성하다|form 양식|less 더 적은|fee 수수료|bag 가방|solve 해결하다|wi-fi 와이파이|die 꺼지다, 죽다|link 링크|o'clock ~시 (정각)|eleven 열하나|fifth 다섯 번째|mr ~씨 (남자)
jeju 제주|seoul 서울|busan 부산|canada 캐나다|london 런던|korea 한국|june 유월|march 삼월|may 오월, ~일지도 모른다|app 앱|launch 출시하다, 출시|point 점, 요점|group 그룹|user 사용자|service 서비스|heater 히터|repair 고치다|rather 차라리|sunlight 햇빛|lovely 정말 좋은|electricity 전기|possible 가능한|lower 낮추다|ideally 가장 좋기로는|according ~에 따르면|commute 통근하다|ride 타다|bike 자전거|continue 계속되다|build 짓다|road 길|everything 모든 것|offer 제안|give 주다|easily 쉽게|marathon 마라톤|line 줄, 선|moment 순간|earlier 더 일찍|theory 이론|understand 이해하다|correctly 올바르게|appreciate 고맙게 여기다|two-bedroom 방 두 개짜리|happen 일어나다|rise 오르다|become ~이 되다|harder 더 어려운|bear 낳다|story 이야기|younger 더 어린|truth 사실|ring 울리다|life 인생|decision 결정`;

const IRREGULAR = `understood understand|given give|born bear|rang ring|became become|woken wake|kept keep|ran run|thought think|heard hear|went go|gone go|had have|did do|does do|done do|was is|were are|been is|be is|made make|took take|came come|saw see|seen see|got get|gave give|ate eat|told tell|said say|left leave|lost lose|found find|bought buy|paid pay|met meet|woke waken|wake waken|thought think|knew know|heard hear|sat sit|sent send|spent spend|wore wear|children child|teeth tooth|feet foot|an a|better good|spoke speak|wrote write|put put|felt feel|kept keep|ran run|told tell|forgot forget|cannot can|can't can|don't do|doesn't do|didn't do|i'm am|i'll will|i'd would|it's it|that's that|what's what|won't will|you're you|isn't is|driving drive|taking take|making make|having have|leaving leave|moving move|staying stay|getting get|running run|stopped stop|planning plan|invited invite|invite invite`;

let map: Map<string, string> | null = null;
function table(): Map<string, string> {
  if (map) return map;
  map = new Map();
  for (const x of COMMON.split(/[|\n]/)) { const i = x.indexOf(' '); map.set(x.slice(0, i), x.slice(i + 1)); }
  // 배운 단어의 뜻이 먼저. 여러 낱말로 된 표현은 낱말 하나로 찾을 수 없다
  for (const w of allWords()) if (!w.en.includes(' ')) map.set(w.en.toLowerCase(), w.ko);
  return map;
}
const irregular = new Map(IRREGULAR.split('|').map((x) => x.split(' ') as [string, string]));

/** 낱말의 뜻. 변화형(s, ed, ing)도 원래 말로 찾는다. 모르면 null */
export function gloss(raw: string): { en: string; ko: string } | null {
  const w = raw.toLowerCase().replace(/[‘’]/g, "'").replace(/^[^a-z]+|[^a-z]+$/g, '');
  if (!w) return null;
  const t = table();
  const tries = [w, irregular.get(w) || '', w.replace(/'s$/, ''), w.replace(/s$/, ''), w.replace(/es$/, ''), w.replace(/ies$/, 'y'),
    w.replace(/ed$/, ''), w.replace(/d$/, ''), w.replace(/ied$/, 'y'), w.replace(/ing$/, ''), w.replace(/ing$/, 'e'), w.replace(/(.)\1(ed|ing)$/, '$1')];
  for (const x of tries) { const ko = x.length > 0 ? t.get(x) : undefined; if (ko) return { en: x, ko }; }
  return null;
}
