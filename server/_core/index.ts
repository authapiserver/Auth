import "dotenv/config";
import express from "express";
import cookieParser from "cookie-parser";
import { createServer } from "http";
import net from "net";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { seedAdminUser } from "../seed";
import {
  getKeyByValue,
  updateKey,
  logKeyValidation,
  getPackageByToken,
  getPackageById,
} from "../db";
import { calculateExpiry, isKeyExpired } from "../keyGenerator";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  const app = express();
  const server = createServer(app);

  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  app.use(cookieParser());

  // ─── API Pública para iOS ───────────────────────────────────────────────────
  app.use("/api/public", (req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
    if (req.method === "OPTIONS") return res.sendStatus(200);
    next();
  });

  /**
   * GET /api/public/package-info/:token
   * Retorna informações do package (nome e link de contato) para a tela de login.
   */
  app.get("/api/public/package-info/:token", async (req, res) => {
    const { token } = req.params;
    if (!token) return res.status(400).json({ success: false, message: "Token não informado" });

    const pkg = await getPackageByToken(token);
    if (!pkg) return res.status(404).json({ success: false, message: "Package não encontrado" });

    return res.json({
      success: true,
      name: pkg.name,
      contactLink: pkg.contactLink || null,
    });
  });

  /**
   * POST /api/public/validate-key
   * Body: { key: string, deviceId: string, packageToken: string }
   */
  app.post("/api/public/validate-key", async (req, res) => {
    const { key, deviceId, packageToken } = req.body ?? {};
    const ip = req.ip ?? req.headers["x-forwarded-for"]?.toString();
    const ua = req.headers["user-agent"];

    if (!key) return res.status(400).json({ success: false, result: "invalid", message: "Key não informada" });
    if (!packageToken) return res.status(400).json({ success: false, result: "invalid", message: "Token do Package não informado" });
    if (!deviceId) return res.status(400).json({ success: false, result: "invalid", message: "ID do Dispositivo não informado" });

    const keyUpper = key.toUpperCase().trim();
    const record = await getKeyByValue(keyUpper);
    const pkg = await getPackageByToken(packageToken);

    if (!record) {
      await logKeyValidation({ key: keyUpper, result: "invalid", ipAddress: ip, userAgent: ua, deviceId, packageToken });
      return res.status(404).json({ success: false, result: "invalid", message: "Key inválida" });
    }

    if (!pkg) {
      return res.status(404).json({ success: false, result: "invalid", message: "Package inválido" });
    }

    // Verifica se o package está ativo
    if (pkg.isActive === 0) {
      await logKeyValidation({ key: keyUpper, result: "package_disabled", ipAddress: ip, userAgent: ua, deviceId, packageToken });
      return res.status(403).json({ success: false, result: "package_disabled", message: "Este Package está em manutenção. Tente novamente mais tarde." });
    }

    // Verifica se a key pertence a este package (se vinculada)
    if (record.packageId && record.packageId !== pkg.id) {
      await logKeyValidation({ key: keyUpper, keyId: record.id, result: "wrong_package", ipAddress: ip, userAgent: ua, deviceId, packageToken });
      return res.status(403).json({ success: false, result: "wrong_package", message: "Esta key não pertence a este Package" });
    }

    // Verifica vinculação de dispositivo
    if (record.deviceId && record.deviceId !== deviceId) {
      await logKeyValidation({ key: keyUpper, keyId: record.id, result: "wrong_device", ipAddress: ip, userAgent: ua, deviceId, packageToken });
      return res.status(403).json({ success: false, result: "wrong_device", message: "Esta key já está sendo usada em outro dispositivo" });
    }

    if (record.status === "banned") {
      await logKeyValidation({ key: keyUpper, keyId: record.id, result: "banned", ipAddress: ip, userAgent: ua, deviceId, packageToken });
      return res.status(403).json({ success: false, result: "banned", message: "Key banida" });
    }

    if (record.status === "paused") {
      await logKeyValidation({ key: keyUpper, keyId: record.id, result: "paused", ipAddress: ip, userAgent: ua, deviceId, packageToken });
      return res.status(403).json({ success: false, result: "paused", message: "Key pausada temporariamente" });
    }

    // Verifica expiração
    if (record.status === "active" && record.expiresAt && isKeyExpired(record.expiresAt)) {
      await updateKey(record.id, { status: "expired" });
      await logKeyValidation({ key: keyUpper, keyId: record.id, result: "expired", ipAddress: ip, userAgent: ua, deviceId, packageToken });
      return res.status(403).json({ success: false, result: "expired", message: "Key expirada" });
    }

    if (record.status === "expired") {
      await logKeyValidation({ key: keyUpper, keyId: record.id, result: "expired", ipAddress: ip, userAgent: ua, deviceId, packageToken });
      return res.status(403).json({ success: false, result: "expired", message: "Key expirada" });
    }

    // Ativação ou Atualização
    let expiresAt = record.expiresAt;
    let activatedAt = record.activatedAt;
    const updates: any = { lastCheckedAt: new Date() };

    if (record.status === "pending") {
      activatedAt = new Date();
      expiresAt = calculateExpiry(activatedAt, record.durationDays, record.extraDays ?? 0);
      updates.status = "active";
      updates.activatedAt = activatedAt;
      updates.expiresAt = expiresAt;
      updates.deviceId = deviceId; // Vincula ao primeiro dispositivo que usar
    } else if (!record.deviceId) {
      updates.deviceId = deviceId; // Vincula se ainda não tiver vínculo
    }

    await updateKey(record.id, updates);
    await logKeyValidation({ key: keyUpper, keyId: record.id, result: "success", ipAddress: ip, userAgent: ua, deviceId, packageToken });

    return res.json({
      success: true,
      result: "success",
      key: keyUpper,
      status: "active",
      packageName: pkg.name,
      activatedAt: (activatedAt || record.activatedAt)?.toISOString(),
      expiresAt: (expiresAt || record.expiresAt)?.toISOString(),
      durationDays: record.durationDays + (record.extraDays ?? 0),
      message: "Key Validada com Sucesso",
    });
  });

  /**
   * POST /api/public/check-key
   * Body: { key: string, deviceId: string, packageToken: string }
   */
  app.post("/api/public/check-key", async (req, res) => {
    const { key, deviceId, packageToken } = req.body ?? {};
    if (!key || !deviceId || !packageToken) {
      return res.status(400).json({ success: false, result: "invalid", message: "Dados incompletos" });
    }

    const keyUpper = key.toUpperCase().trim();
    const record = await getKeyByValue(keyUpper);
    const pkg = await getPackageByToken(packageToken);

    if (!record || !pkg) return res.status(404).json({ success: false, result: "invalid", message: "Inválido" });
    if (pkg.isActive === 0) return res.status(403).json({ success: false, result: "package_disabled", message: "Package em manutenção" });
    if (record.packageId && record.packageId !== pkg.id) return res.status(403).json({ success: false, result: "wrong_package", message: "Key inválida para este package" });
    if (record.deviceId && record.deviceId !== deviceId) return res.status(403).json({ success: false, result: "wrong_device", message: "Key vinculada a outro dispositivo" });
    if (record.status === "banned") return res.status(403).json({ success: false, result: "banned", message: "Key banida" });
    if (record.status === "paused") return res.status(403).json({ success: false, result: "paused", message: "Key pausada" });
    
    if (record.expiresAt && isKeyExpired(record.expiresAt)) {
      await updateKey(record.id, { status: "expired" });
      return res.status(403).json({ success: false, result: "expired", message: "Key expirada" });
    }

    if (record.status === "expired") {
      return res.status(403).json({ success: false, result: "expired", message: "Key expirada" });
    }

    await updateKey(record.id, { lastCheckedAt: new Date() });

    return res.json({
      success: true,
      result: "valid",
      key: keyUpper,
      status: record.status,
      packageName: pkg.name,
      expiresAt: record.expiresAt?.toISOString(),
      remainingMs: record.expiresAt ? Math.max(0, record.expiresAt.getTime() - Date.now()) : null,
      activatedAt: record.activatedAt?.toISOString(),
    });
  });

  registerOAuthRoutes(app);

  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );

  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  server.listen(port, async () => {
    console.log(`Server running on http://localhost:${port}/`);
    await seedAdminUser();
  });
}

startServer().catch(console.error);
