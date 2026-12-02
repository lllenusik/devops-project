import { defineConfig } from "vite";

export default defineConfig({
    server: {
        proxy: {
            "/api": {
                target: "http://127.0.0.1",
                changeOrigin: true,
                headers: {
                    Host: "games.localhost",
                },
                rewrite: (path) => path.replace(/^\/api/, ""),
            },
        },
    },
});
