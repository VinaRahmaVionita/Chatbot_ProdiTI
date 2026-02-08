import express from "express";
import {
  showChatRoom,
  sendChatMessage,
  newChat,
  toggleFavorite,
  showFavoriteChats,
  showChatHistory,
  deleteChatHistory,
  continueChat,
  logout
} from "../controllers/controller_chat.js";
import { isAuthenticated, isStudent, isTeacher } from "../middlewares/middleware.js";

const router = express.Router();

// ============================
// ROUTE UNTUK STUDENT
// ============================

// Halaman utama chat
router.get("/", isAuthenticated, isStudent, showChatRoom);

// Kirim pesan ke Qwen AI
router.post("/send", isAuthenticated, isStudent, sendChatMessage);

// Hapus semua chat (reset)
router.get("/new", isAuthenticated, isStudent, newChat);

// Tambah / hapus favorit
router.post("/favorite", isAuthenticated, isStudent, toggleFavorite);

// Tampilkan daftar chat favorit
router.get("/favorites", isAuthenticated, isStudent, showFavoriteChats);

// ✅ Tampilkan daftar riwayat chat (history)
router.get("/history", isAuthenticated, isStudent, showChatHistory);

// Lanjutkan chat dari riwayat
router.get("/continue", isAuthenticated, isStudent, continueChat);

// Hapus salah satu riwayat chat
router.post("/history/delete", isAuthenticated, isStudent, deleteChatHistory);

//logout
router.get("/logout", logout);

// ============================
// ROUTE UNTUK TEACHER / ADMIN
// ============================
router.get("/admin", isAuthenticated, isTeacher, (req, res) => {
  res.render("administrator", {
    fullname: req.session.fullname,
    username: req.session.username,
    nim: req.session.nim,
    courses: req.session.courses || [],
    roleMessage: req.session.detectedRole,
    profileImage: req.session.profileImage || "/default-avatar.png",
  });
});

export default router;
