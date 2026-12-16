import { defineConfig, loadEnv } from "vite";
import { registrationHandler } from "./server/register.js";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), [
    "SUPABASE_SECRET_KEY",
    "VITE_SUPABASE_URL",
  ]);
  // As credenciais do servidor nunca entram em define ou no bundle do cliente.
  function setup(server) {
    const register = registrationHandler({ ...env, local: true });
    server.middlewares.use("/api/register", register);
  }
  return {
    server: { port: 5173, strictPort: true },
    plugins: [
      {
        name: "girassol-registration",
        configureServer: setup,
        configurePreviewServer: setup,
      },
    ],
  };
});
