import express from "express";
import {
  showLoginPage,
  handleLogin,
  handleLogout,
  showAdminPage
} from "../controllers/controller_login.js";
import { isAuthenticated } from "../middlewares/middleware.js";
import { showChatRoom } from "../controllers/controller_chat.js";

const router = express.Router();

router.get("/", showLoginPage);
router.post("/login", handleLogin);
router.get("/logout", handleLogout);

// Proteksi halaman setelah login
router.get("/chat", isAuthenticated, showChatRoom);
router.get("/administrator", isAuthenticated, showAdminPage);

export default router;
