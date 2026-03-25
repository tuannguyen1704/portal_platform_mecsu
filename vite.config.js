import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  css: {
    preprocessorOptions: {
      scss: {
        // Tắt các cảnh báo cũ của Sass nếu cần
        quietDeps: true,
      },
    },
  },
});
