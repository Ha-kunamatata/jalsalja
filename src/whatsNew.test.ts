import { describe, it, expect } from 'vitest';
import { NOTES, unseenNote, noteDate, notesHTML, type Note } from './whatsNew';

const notes: Note[] = [
  { id: '2026-12-20', title: '둘째', items: ['b'] },
  { id: '2026-12-09', title: '첫째', items: ['a'] },
];

describe('새로 바뀐 점', () => {
  it('처음 여는 기기에는 띄우지 않는다', () => {
    expect(unseenNote(notes, null)).toBeNull();
  });
  it('본 것보다 새 묶음이 있으면 맨 앞 묶음을 띄운다', () => {
    expect(unseenNote(notes, '2026-12-09')?.title).toBe('둘째');
    expect(unseenNote(notes, '2026-12-20')).toBeNull();
  });
  it('날짜를 한국어로 읽는다', () => {
    expect(noteDate('2026-12-09')).toBe('12월 9일');
  });
  it('묶음은 새것이 앞이고 id는 날짜 꼴이며 겹치지 않는다', () => {
    const ids = NOTES.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
    ids.forEach((id) => expect(id).toMatch(/^\d{4}-\d{2}-\d{2}$/));
    expect([...ids].sort().reverse()).toEqual(ids);
    NOTES.forEach((n) => expect(n.items.length).toBeGreaterThan(0));
  });
  it('글자를 이스케이프한다', () => {
    expect(notesHTML([{ id: '2026-01-02', title: '<b>', items: ['&'] }])).toContain('&lt;b&gt;');
  });
});
