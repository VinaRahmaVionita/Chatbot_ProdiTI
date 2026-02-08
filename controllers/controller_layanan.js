import pool from "../config/db.js";
import path from "path";
import fs from "fs";

/// 📄 Menampilkan semua dokumen
export const getAllDokumen = async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM dokumen ORDER BY id DESC");
    res.render("layanan", {
      dokumen: result.rows,
      keyword: "",
      fullname: req.session.fullname || "Admin",
      username: req.session.username || "administrator",
      profileImage: req.session.profileImage || "/images/default-avatar.png"
    });

  } catch (err) {
    console.error("❌ Gagal ambil data dokumen:", err);
    res.status(500).send("Gagal memuat data dokumen");
  }
};

// 🔍 Fungsi Search Dokumen berdasarkan nama_dokumen
export const searchDokumen = async (req, res) => {
  try {
    const { keyword } = req.query; 
    const result = await pool.query(
      "SELECT * FROM dokumen WHERE LOWER(nama_dokumen) LIKE LOWER($1) ORDER BY id DESC",
      [`%${keyword}%`]
    );

    res.render("layanan", {
      dokumen: result.rows,
      keyword: "",
      fullname: req.session.fullname || "Admin",
      username: req.session.username || "administrator",
      profileImage: req.session.profileImage || "/images/default-avatar.png"
    });

  } catch (err) {
    console.error("❌ Gagal mencari dokumen:", err);
    res.status(500).send("Gagal mencari dokumen");
  }
};

// ➕ Menampilkan form tambah dokumen
export const showAddForm = (req, res) => {
  res.render("tambah_dokumen");
};

// ➕ Menyimpan dokumen baru
export const addDokumen = async (req, res) => {
  try {
    const { nama_dokumen, deskripsi } = req.body;
    const file = req.file;
    const file_path = file ? `uploads/${file.filename}` : "";

    await pool.query(
      "INSERT INTO dokumen (nama_dokumen, deskripsi, file_path) VALUES ($1, $2, $3)",
      [nama_dokumen, deskripsi, file_path]
    );

    res.redirect("/layanan/data-layanan");
  } catch (err) {
    console.error("❌ Gagal tambah dokumen:", err);
    res.status(500).send("Gagal menyimpan dokumen");
  }
};

// ✏️ Mengupdate dokumen
export const updateDokumen = async (req, res) => {
  try {
    const { id } = req.params;
    const { nama_dokumen, deskripsi } = req.body;
    const file = req.file;

    let file_path = null;
    if (file) file_path = `uploads/${file.filename}`;

    if (file_path) {
      await pool.query(
        "UPDATE dokumen SET nama_dokumen=$1, deskripsi=$2, file_path=$3 WHERE id=$4",
        [nama_dokumen, deskripsi, file_path, id]
      );
    } else {
      await pool.query(
        "UPDATE dokumen SET nama_dokumen=$1, deskripsi=$2 WHERE id=$3",
        [nama_dokumen, deskripsi, id]
      );
    }

    res.redirect("/layanan/data-layanan");
  } catch (err) {
    console.error("❌ Gagal update dokumen:", err);
    res.status(500).send("Gagal mengupdate dokumen");
  }
};

// 🗑️ Menghapus dokumen
export const deleteDokumen = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query("SELECT file_path FROM dokumen WHERE id = $1", [id]);
    if (result.rows.length > 0) {
      const filePath = path.join(result.rows[0].file_path);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }

    await pool.query("DELETE FROM dokumen WHERE id = $1", [id]);
    res.redirect("/layanan/data-layanan");
  } catch (err) {
    console.error("❌ Gagal hapus dokumen:", err);
    res.status(500).send("Gagal menghapus dokumen");
  }
};
