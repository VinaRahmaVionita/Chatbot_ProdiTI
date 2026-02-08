import express from "express";
import pool from "../config/db.js";
import path from "path";

const router = express.Router();

// 🔹 Menampilkan daftar dokumen (dengan filter & search)
router.get("/", async (req, res) => {
  const searchQuery = req.query.q ? req.query.q.trim().toLowerCase() : "";

  try {
    let result = await pool.query("SELECT * FROM dokumen ORDER BY created_at DESC");

    // Filter hanya file PDF dan DOCX
    let dokumenList = result.rows.filter(doc => {
      const ext = path.extname(doc.file_path).toLowerCase();
      return ext === ".pdf" || ext === ".docx";
    });

    // 🔹 Filter berdasarkan pencarian (jika ada)
    if (searchQuery) {
      dokumenList = dokumenList.filter(doc =>
        doc.nama_dokumen.toLowerCase().includes(searchQuery) ||
        (doc.deskripsi && doc.deskripsi.toLowerCase().includes(searchQuery))
      );
    }

    // ✅ Kirim juga data session untuk digunakan di dokumen.ejs
    res.render("dokumen", {
      dokumenList,
      searchQuery,
      profileImage: req.session.profileImage || "/default-avatar.png",
      fullname: req.session.fullname || "Pengguna",
      username: req.session.username || "user"
    });
  } catch (err) {
    console.error("❌ Gagal mengambil data dokumen:", err);
    res.status(500).send("Terjadi kesalahan saat mengambil data dokumen.");
  }
});

export default router;
