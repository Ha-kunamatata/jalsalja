// Vite가 '?url'로 가져온 파일을 배포 주소 문자열로 바꿔 준다
declare module '*?url' {
  const url: string;
  export default url;
}

interface ImportMeta {
  readonly env: { readonly BASE_URL: string; readonly [k: string]: unknown };
}

/** 빌드 표시 (vite.config.ts의 define) */
declare const __APP_BUILD__: string;
