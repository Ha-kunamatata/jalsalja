// 프로필 입력 정리 (의존성 없음: state.ts가 불러 쓴다)
/** 프로필 한 줄 소개와 태그 정리 (저장 전) */
export function cleanProfile(raw: { nick?: unknown; bio?: unknown; tags?: unknown }): { nick: string; bio: string; tags: string[] } {
  const s = (v: unknown, n: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
  const list = Array.isArray(raw.tags) ? raw.tags : String(raw.tags ?? '').split(/[,，#\n]/);
  const tags = [...new Set(list.map((t) => s(t, 12)).filter(Boolean))].slice(0, 5);
  return { nick: s(raw.nick, 20), bio: s(raw.bio, 60), tags };
}
