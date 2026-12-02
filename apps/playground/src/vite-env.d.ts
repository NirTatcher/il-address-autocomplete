/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SITE_ORIGIN?: string;
  readonly VITE_GOATCOUNTER_COUNT_URL?: string;
  readonly VITE_GOATCOUNTER_SCRIPT?: string;
  readonly VITE_ANALYTICS_DEV?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module "*?url" {
  const url: string;
  export default url;
}