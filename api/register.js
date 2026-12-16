import { registrationHandler } from "../server/register.js";
export default registrationHandler({
  SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
  VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL,
  GIRASSOL_PRIVATE_ORIGIN: process.env.GIRASSOL_PRIVATE_ORIGIN,
});
