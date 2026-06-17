export const env = {
  port: Number(process.env.PORT ?? 3001),
  jwtSecret: process.env.JWT_SECRET ?? "troque-esta-chave-em-producao",
  adminUsername: process.env.ADMIN_USERNAME ?? "admin",
  adminPassword: process.env.ADMIN_PASSWORD ?? "admin123",
  clientOrigin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173",
  cartolaAuthToken: process.env.CARTOLA_AUTH_TOKEN ?? "",
  cartolaXGlbTag: process.env.CARTOLA_X_GLB_TAG ?? "",
  cartolaXGlbApp: process.env.CARTOLA_X_GLB_APP ?? "",
  cartolaXGlbAuth: process.env.CARTOLA_X_GLB_AUTH ?? "",
  cartolaLeagueSlug: process.env.CARTOLA_LEAGUE_SLUG ?? "",
  cartolaSyncIntervalMinutes: Number(process.env.CARTOLA_SYNC_INTERVAL_MINUTES ?? 15),
  cartolaAuthCookie: process.env.CARTOLA_AUTH_COOKIE ?? "",
  cartolaAuthReferer: process.env.CARTOLA_AUTH_REFERER ?? "https://cartola.globo.com/",
  cartolaAuthOrigin: process.env.CARTOLA_AUTH_ORIGIN ?? "https://cartola.globo.com"
};
