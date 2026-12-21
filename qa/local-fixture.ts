import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { fixture } from "./fixture-middleware";
export default defineConfig({ plugins: [react(), tailwind(),fixture()], define: {"import.meta.env.VITE_SUPABASE_URL": "(window.location.origin + '/fixture')"} });
