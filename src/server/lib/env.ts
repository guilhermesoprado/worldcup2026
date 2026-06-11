export const env = {
  port: Number(process.env.PORT ?? 3001),
  jwtSecret: process.env.JWT_SECRET ?? "troque-esta-chave-em-producao",
  adminUsername: process.env.ADMIN_USERNAME ?? "admin",
  adminPassword: process.env.ADMIN_PASSWORD ?? "admin123",
  clientOrigin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173"
};
