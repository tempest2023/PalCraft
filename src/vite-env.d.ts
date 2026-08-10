/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_GAMEANALYTICS_GAME_KEY?: string;
  readonly VITE_GAMEANALYTICS_SECRET_KEY?: string;
  readonly VITE_DISTRIBUTION_CHANNEL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
