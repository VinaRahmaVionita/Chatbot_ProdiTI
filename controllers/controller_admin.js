import fetch from "node-fetch";
import pool from "../config/db.js";

const MOODLE_BASE_URL = "https://pkbm.ilmuku.id";

// ==============================
// TAMPILKAN HALAMAN ADMIN
// ==============================
export const showAdminPage = async (req, res) => {
  const token = req.session.token;
  const userId = req.session.userId;

  // 🔹 Jika belum login, redirect ke halaman login
  if (!token || !userId) {
    return res.redirect("/");
  }

  // 🔹 Default value
  let profileImage = "/default-avatar.png";
  let fullname = req.session.fullname || "Administrator";
  let role = req.session.role || "admin";
  let username = req.session.username || "admin";

  try {
    // 🔹 Ambil data profil dari Moodle
    const response = await fetch(
      `${MOODLE_BASE_URL}/webservice/rest/server.php?wstoken=${token}&wsfunction=core_webservice_get_site_info&moodlewsrestformat=json`
    );

    const data = await response.json();

    if (data && !data.exception) {
      fullname = data.fullname || fullname;
      username = data.username || username;
      profileImage = data.userpictureurl
        ? data.userpictureurl
        : `${MOODLE_BASE_URL}/user/pix.php/${data.userid}/f1.jpg?token=${token}`;
    }

    // 🔹 Ambil role user dari database PostgreSQL
    const roleResult = await pool.query(
      'SELECT role FROM "user" WHERE id = $1',
      [userId]
    );

    if (roleResult.rows.length > 0) {
      role = roleResult.rows[0].role;
      // ✅ Simpan ke session biar bisa dipakai lagi nanti
      req.session.role = role;
    }

    // 🔹 Render halaman administrator.ejs
    res.render("administrator", {
      fullname,
      username,
      role,
      profileImage,
    });
  } catch (err) {
    console.error("❌ Gagal memuat halaman admin:", err);
    res
      .status(500)
      .send("Terjadi kesalahan saat memuat halaman administrator.");
  }
};

// ==============================
// LOGOUT ADMIN
// ==============================
export const logoutAdmin = (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      console.error("❌ Gagal logout:", err);
      return res.status(500).send("Gagal logout.");
    }
    res.redirect("/");
  });
};
