import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import path from "node:path";
import cors from "cors";
import cookieParser from "cookie-parser";
import dotenv from "dotenv";
import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { Server as SocketServer } from "socket.io";
import authRoutes from "./routes/authRoutes.js";
import { connectDB } from "./config/db.js";
import categoryRoutes from "./routes/categoryRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import searchRoutes from "./routes/searchRoutes.js";
import favouriteRoutes from "./routes/favouriteRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import conversationRoutes from "./routes/conversationRoutes.js";
import messageRoutes from "./routes/messageRoutes.js";
import { configureSocket } from "./socket/socketHandler.js";
import { startReservationExpiryJob } from "./utils/reservationExpiry.js";
import reportRoutes from "./routes/reportRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
dotenv.config({ path: path.join(projectRoot, ".env") });

const app = express();
const httpServer = createServer(app);
const port = Number(process.env.PORT) || 5000;
const clientUrl = new URL(process.env.CLIENT_URL || "http://localhost:5173").origin;

if (process.env.TRUST_PROXY === "1") app.set("trust proxy", 1);
app.use(cors({ origin: clientUrl, credentials: true }));
app.use(helmet());
app.use(cookieParser());
app.use("/api", rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "TooManyRequests", message: "Too many requests. Please wait a moment and try again." },
}));
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/products", productRoutes);
app.use("/api/search", searchRoutes);
app.use("/api/favourites", favouriteRoutes);
app.use("/api/users", userRoutes);
app.use("/api/conversations", conversationRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/admin", adminRoutes);

app.get("/api/health", (_request, response) => {
  response.json({ status: "ok", app: "CAMPUS API" });
});

app.use((error, _request, response, next) => {
  if (response.headersSent) return next(error);
  console.error("Unhandled API request error:", error.message);
  response.status(500).json({ error: "InternalServerError", message: "Something went wrong. Please try again." });
});

// Socket.IO shares this HTTP server; chat connections authenticate with the access JWT.
const io = new SocketServer(httpServer, {
  cors: { origin: clientUrl, credentials: true },
});
configureSocket(io);

httpServer.listen(port, () => {
  console.log(`CAMPUS API listening on http://localhost:${port}`);
  connectDB().then((connected) => {
    if (connected) startReservationExpiryJob();
  }).catch((error) => {
    console.error("MongoDB connection failed:", error.message);
  });
});

async function shutdown(signal) {
  console.log(`${signal} received; closing CAMPUS API`);
  io.close(async () => {
    const mongoose = await import("mongoose");
    await mongoose.default.disconnect();
    process.exit(0);
  });
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));
