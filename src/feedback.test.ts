import { describe, it, expect } from 'vitest';
import { feedbackMailto, deviceInfo, FEEDBACK_TO } from './feedback';

describe('의견 보내기 메일', () => {
  it('받는 주소, 제목, 본문을 넣는다', () => {
    const info = deviceInfo({ build: '1.0.0 (2026-12-08, abc1234)', where: '자금 (ledger)', app: '안드로이드 앱', ua: 'UA', w: 360, h: 780, theme: 'warm' });
    const url = feedbackMailto('bug', '  저장이 안 돼요 & 멈춰요 ', info);
    expect(url.startsWith(`mailto:${FEEDBACK_TO}?subject=`)).toBe(true);
    const q = new URLSearchParams(url.split('?')[1]);
    expect(q.get('subject')).toBe('[잘살자 의견] 오류가 있어요');
    expect(q.get('body')).toContain('저장이 안 돼요 & 멈춰요\n\n----\n버전: 1.0.0');
    expect(q.get('body')).toContain('크기: 360x780, 테마 warm');
  });
});
