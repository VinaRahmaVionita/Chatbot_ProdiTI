import pool from "../config/db.js";

/// 📄 Tampilkan semua prompt + fitur search
export const getAllPrompt = async (req, res) => {
  try {
    const keyword = req.query.keyword || "";
    let query = "SELECT * FROM prompts";
    let values = [];

    if (keyword) {
      query += " WHERE pertanyaan ILIKE $1 OR category ILIKE $1";
      values.push(`%${keyword}%`);
    }

    // Urutkan dari ID kecil ke besar (data baru di bawah)
    query += " ORDER BY id ASC";
    const result = await pool.query(query, values);

    // Tambahkan data user dari session ke render
    res.render("prompt", {
      prompts: result.rows,
      keyword,
      fullname: req.session.fullname || "Admin",
      username: req.session.username || "administrator",
      profileImage: req.session.profileImage || "/images/default-avatar.png"
    });
  } catch (err) {
    console.error("❌ Gagal mengambil data prompt:", err);
    res.status(500).send("Terjadi kesalahan saat mengambil data prompt.");
  }
};


/// ➕ Tambah prompt baru
export const addPrompt = async (req, res) => {
  try {
    const { pertanyaan, category } = req.body;
    await pool.query(
      "INSERT INTO prompts (pertanyaan, category) VALUES ($1, $2)",
      [pertanyaan, category]
    );
    res.redirect("/prompt");
  } catch (err) {
    console.error("❌ Gagal menambah prompt:", err);
    res.status(500).send("Gagal menambah data prompt.");
  }
};

/// ✏️ Edit prompt
export const editPrompt = async (req, res) => {
  try {
    const { id } = req.params;
    const { pertanyaan, category } = req.body;
    await pool.query(
      "UPDATE prompts SET pertanyaan=$1, category=$2 WHERE id=$3",
      [pertanyaan, category, id]
    );
    res.redirect("/prompt");
  } catch (err) {
    console.error("❌ Gagal mengedit prompt:", err);
    res.status(500).send("Gagal memperbarui data prompt.");
  }
};

/// 🗑️ Hapus prompt
export const deletePrompt = async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("DELETE FROM prompts WHERE id=$1", [id]);
    res.redirect("/prompt");
  } catch (err) {
    console.error("❌ Gagal menghapus prompt:", err);
    res.status(500).send("Gagal menghapus data prompt.");
  }
};
