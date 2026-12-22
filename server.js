import express from "express";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import { apiRouter } from "./server/api.js";
import { connectMongoDB, getDatabaseBackend, getDatabaseStatusMessage } from "./server/mongo.js";
dotenv.config({ override: true });
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
async function startServer() {
  await connectMongoDB();
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  const isProduction = process.env.NODE_ENV === "production";
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ extended: true, limit: "50mb" }));
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      service: "pixora",
      stack: "MERN",
      database: getDatabaseBackend(),
      databaseStatus: getDatabaseStatusMessage(),
      timestamp: new Date().toISOString()
    });
  });
  app.use("/api", apiRouter);
  app.use("/api", (err, _req, res, _next) => {
    console.error("[PIXORA API ERROR]", err instanceof Error ? err.message : "Unexpected server error");
    res.status(500).json({ error: "An unexpected server error occurred. Please try again." });
  });
  if (isProduction) {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.resolve(distPath, "index.html"));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(
      `Pixora MERN server running on http://0.0.0.0:${PORT} [${isProduction ? "production" : "development"}] | DB: ${getDatabaseBackend()}`
    );
  });
}
startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
