// 건강 데이터 저장소: 계정별 localStorage + Firestore 실시간 동기화
import { emptyHealth, hasContent, normalizeHealth, type HealthData } from './model';
import { createDocStore } from '../docStore';

const store = createDocStore<HealthData>({
  name: 'health',
  localKey: (uid) => `lifemgr_health_${uid || 'local'}`,
  empty: emptyHealth,
  normalize: normalizeHealth,
  hasContent,
  event: 'health:sync',
});

export const getHealth = (): HealthData => store.get();
export const getSyncState = () => store.syncState();
/** 변경 확정: 로컬 저장 + 클라우드 업로드 예약 */
export const commitHealth = (): boolean => {
  const ok = store.commit();
  // 영양제 체크, 병원 기록이 바뀌면 미리 적어 둔 알림도 다시 적는다
  void import('../spaceNotesView').then((m) => m.scheduleSpaceNotes()).catch(() => {});
  return ok;
};
/** 통째로 교체 (실행 취소, 백업 불러오기) */
export const replaceHealth = (next: HealthData) => store.replace(next);
/** 로그인: 계정 데이터 불러오고 실시간 동기화 시작 */
export const startHealthSession = (uid: string, onChange: (reason: 'sync' | 'first') => void) => store.start(uid, onChange);
export const stopHealthSession = () => store.stop();
