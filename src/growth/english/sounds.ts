// 한국인이 헷갈리기 쉬운 소리 열 쌍 (잘살자가 직접 쓴 것). 여러 목소리로 섞어 들으며 귀를 연다
import type { Sentence } from './content';
import type { Voice } from './stories';

export interface Sound { id: string; a: string; b: string; title: string; how: string; pairs: [string, string][]; say: Sentence }
const s = (id: string, a: string, b: string, title: string, how: string, pairs: string, say: string): Sound => {
  const [en, ko] = say.split('|');
  return { id, a, b, title, how, pairs: pairs.split(' ').map((x) => x.split('/') as [string, string]), say: { en, ko } };
};

export const SOUNDS: Sound[] = [
  s('sdrl', 'R', 'L', 'rice와 lice', 'L은 혀끝을 윗니 바로 뒤에 꾹 대요. R은 혀가 아무 데도 닿지 않고, 입술을 살짝 오므려요.', 'rice/lice right/light road/load read/lead rock/lock wrong/long', 'I read a long letter on the right side of the road.|길 오른쪽에서 긴 편지를 읽었어요.'),
  s('sdpf', 'F', 'P', 'fan과 pan', 'F는 윗니를 아랫입술에 살짝 대고 바람을 내보내요. P는 두 입술을 붙였다가 터뜨려요.', 'fan/pan fool/pool face/pace fast/past coffee/copy fork/pork', 'Put the fork next to the frying pan.|포크를 프라이팬 옆에 놓아요.'),
  s('sdbv', 'V', 'B', 'vest와 best', 'V는 F처럼 윗니를 아랫입술에 대고 목을 울려요. B는 두 입술을 붙였다 떼요.', 'vest/best van/ban vote/boat very/berry vet/bet curve/curb', 'This is the very best view of the river.|여기가 강이 가장 잘 보이는 곳이에요.'),
  s('sdth', 'TH', 'S', 'think와 sink', 'TH는 혀끝을 윗니와 아랫니 사이로 살짝 내밀고 바람을 내요. S는 혀가 이 뒤에 숨어요.', 'think/sink thick/sick thing/sing mouth/mouse path/pass thumb/sum', 'I think the bath is on the third floor.|욕실은 삼 층인 것 같아요.'),
  s('sddh', 'TH', 'D', 'they와 day', '목을 울리는 TH예요. 혀끝을 이 사이에 두고 울려요. D는 혀를 잇몸에 붙였다 떼요.', 'they/day then/den worthy/wordy breathe/breed there/dare though/dough', 'They said that the weather is better there.|거기 날씨가 더 좋다고 했어요.'),
  s('sdzj', 'Z', 'J', 'pays와 page', 'Z는 S 소리를 내면서 목을 울려요. 벌이 나는 소리예요. J는 혀가 입천장에 붙었다 떨어져요.', 'pays/page zest/jest stays/stage zealous/jealous rays/rage ways/wage', 'The zoo closes at zero degrees.|동물원은 영도가 되면 닫아요.'),
  s('sdii', '긴 ee', '짧은 i', 'sheep과 ship', '긴 소리는 입꼬리를 양옆으로 당겨 길게 내요. 짧은 소리는 힘을 빼고 "이"와 "에" 사이로 툭 내요.', 'sheep/ship leave/live seat/sit cheap/chip feel/fill beat/bit', 'Please sit in this seat and eat a bit.|이 자리에 앉아서 조금 드세요.'),
  s('sduu', '긴 oo', '짧은 u', 'pool과 pull', '긴 소리는 입술을 쭉 내밀고 길게 내요. 짧은 소리는 입술 힘을 빼고 "으"에 가깝게 내요.', 'pool/pull fool/full suit/soot Luke/look stewed/stood who\'d/hood', 'He took a good look at the moon.|그는 달을 한참 바라봤어요.'),
  s('sdae', 'a', 'e', 'bad와 bed', 'bad의 a는 턱을 아래로 크게 내려요. bed의 e는 턱을 조금만 내려요.', 'bad/bed man/men sad/said pan/pen sat/set had/head', 'My dad said the black bag is on the bed.|아빠가 검은 가방이 침대 위에 있다고 했어요.'),
  s('sdow', 'o (오우)', 'aw (어)', 'boat과 bought', 'boat의 o는 "오"에서 "우"로 입술이 모여요. bought은 입을 둥글게 연 채로 끝까지 가만히 둬요.', 'boat/bought low/law coat/caught woke/walk loan/lawn bowl/ball', 'I bought a coat before the long walk home.|집까지 한참 걷기 전에 코트를 샀어요.'),
];
export const soundById = (id: string) => SOUNDS.find((x) => x.id === id);

/** 소리 구별에 쓰는 목소리들 (여러 사람 소리로 익혀야 새 사람 말도 들린다) */
export const EAR_VOICES: Voice[] = ['f', 'm', 'e', 'g'];
/** 받아쓰기로 들어 봤을 때 제 낱말로 또렷이 안 들린 목소리. 만들지도 들려주지도 않는다 (scripts/en-audio/pick_pairs.py) */
const WEAK: Record<string, string> ={ face: 'f', fork: 'g', vest: 'eg', ban: 'eg', berry: 'mg', vet: 'fmg', thick: 'fm', mouth: 'f', path: 'e', thumb: 'g', den: 'mge', wordy: 'f', breed: 'g', dare: 'mf', jest: 'fme', zealous: 'f', sit: 'me', cheap: 'f', beat: 'g', full: 'm', soot: 'me', "who'd": 'fem', sat: 'eg', set: 'e', bought: 'f', law: 'f', coat: 'g', bowl: 'f', stewed: 'e', thing: 'e', day: 'm' };
/** 이 낱말들이 모두 또렷한 목소리 */
export const clearVoices = (...ws: string[]) => EAR_VOICES.filter((v) => ws.every((w) => !WEAK[w]?.includes(v)));
