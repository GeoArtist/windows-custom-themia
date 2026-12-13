import react from "@vitejs/plugin-react";
import { defineConfig, type PluginOption } from "vite-plus";

const host = process.env.TAURI_DEV_HOST;

export default defineConfig({
  plugins: [react() as unknown as PluginOption],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      ignored: ["**/src-tauri/**"],
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
  },
  lint: {
    ignorePatterns: ["dist/**", "docs/**", ".specify/**", "specs/**", "src-tauri/**"],
  },
  fmt: {
    semi: true,
    singleQuote: false,
    ignorePatterns: ["dist/**", "docs/**", ".specify/**", "specs/**", "src-tauri/**", "*.md"],
  },
});
