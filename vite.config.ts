import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: true,
    port: 5173,
  },
  plugins: [
    react(),
    mode === 'development' &&
    componentTagger(),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          "vendor-react": ["react", "react-dom", "react-router-dom"],
          "vendor-motion": ["framer-motion"],
          "vendor-charts": ["recharts"],
          "vendor-pdf": ["jspdf", "html2canvas", "qrcode"],
          "vendor-ocr": ["tesseract.js"],
          "vendor-map": ["leaflet"],
          "vendor-icons": ["lucide-react"],
          "vendor-capacitor": [
            "@capacitor/core",
            "@capacitor/app",
            "@capacitor/camera",
            "@capacitor/filesystem",
            "@capacitor/haptics",
            "@capacitor/local-notifications",
            "@capacitor/preferences",
            "@capacitor/share",
            "@capacitor/browser",
          ],
        },
      },
    },
  },
}));
