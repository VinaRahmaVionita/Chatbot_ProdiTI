import fetch from "node-fetch";
import pool from "../config/db.js";
import bcrypt from "bcrypt";

// Fungsi untuk mapping role Moodle ke Role yang diinginkan
function mapRoleName(shortname) {
  switch (shortname.toLowerCase()) {
    case "student": return "Student";
    case "teacher": return "Teacher";
    case "editingteacher": return "Teacher";
    case "manager": return "Manager";
    default: return "Student";
  }
}

// 🔹 Halaman Login
export const showLoginPage = (req, res) => {
  res.render("login", { error: null });
};

// 🔹 Proses Login ke Moodle
export const handleLogin = async (req, res) => {
  const { username, password } = req.body;

  const saltRounds = 10;
  const hashedPassword = await bcrypt.hash(password, saltRounds);

  try {
    // Ambil token dari Moodle
    const tokenRes = await fetch(
      `https://pkbm.ilmuku.id/login/token.php?username=${encodeURIComponent(username)}&password=${encodeURIComponent(password)}&service=moodle_mobile_app`
    );
    const tokenData = await tokenRes.json();

    if (tokenData.error) {
      return res.render("login", { error: "Login gagal! Periksa username/password." });
    }

    req.session.token = tokenData.token;

    // Ambil info user dari Moodle
    const infoRes = await fetch(
      `https://pkbm.ilmuku.id/webservice/rest/server.php?wstoken=${tokenData.token}&wsfunction=core_webservice_get_site_info&moodlewsrestformat=json`
    );
    const info = await infoRes.json();

    req.session.fullname = info.fullname;
    req.session.username = info.username;
    req.session.nim = info.idnumber || "-";

    // Ambil foto profil dari Moodle
    req.session.profileImage = info.userpictureurl
      ? info.userpictureurl
      : info.userid
        ? `https://pkbm.ilmuku.id/user/pix.php/${info.userid}/f1.jpg?token=${tokenData.token}`
        : "/default-avatar.png";

    // Ambil daftar course user
    const courseRes = await fetch(
      `https://pkbm.ilmuku.id/webservice/rest/server.php?wstoken=${tokenData.token}&wsfunction=core_enrol_get_users_courses&moodlewsrestformat=json&userid=${info.userid}`
    );
    const courses = await courseRes.json();

    let coursesWithRoles = [];
    let detectedRole = "Unknown";

    // Cek role user di setiap course
    for (const c of courses) {
      try {
        const enrolledRes = await fetch(
          `https://pkbm.ilmuku.id/webservice/rest/server.php?wstoken=${tokenData.token}&wsfunction=core_enrol_get_enrolled_users&moodlewsrestformat=json&courseid=${c.id}`
        );
        const enrolledUsers = await enrolledRes.json();
        const me = enrolledUsers.find(u => Number(u.id) === Number(info.userid));

        if (me && me.roles && me.roles.length > 0) {
          const roles = me.roles.map(r => mapRoleName(r.shortname)).join(", ");
          detectedRole = mapRoleName(me.roles[0].shortname);
          coursesWithRoles.push({
            id: c.id,
            fullname: c.fullname,
            shortname: c.shortname,
            roles
          });
        }
      } catch (err) {
        console.error(`❌ Gagal ambil role untuk ${c.fullname}`, err);
      }
    }

    req.session.courses = coursesWithRoles;
    req.session.detectedRole = detectedRole;

    // Simpan / update user di database dan ambil ID-nya
    let userRecord;
    try {
      const existingUser = await pool.query(
        'SELECT * FROM "user" WHERE username = $1',
        [info.username]
      );

      if (existingUser.rows.length === 0) {
        const insertRes = await pool.query(
          'INSERT INTO "user" (fullname, username, nim, password, role) VALUES ($1, $2, $3, $4, $5) RETURNING id',
          [
            info.fullname,
            info.username,
            info.idnumber || "-",
            hashedPassword, 
            detectedRole
          ]
        );
        userRecord = insertRes.rows[0];
      } else {
        const updateRes = await pool.query(
          'UPDATE "user" SET role = $1 WHERE username = $2 RETURNING id',
          [detectedRole, info.username]
        );
        userRecord = updateRes.rows[0];
      }

      // ✅ Simpan id dari tabel user ke session
      req.session.userid = userRecord.id;

    } catch (dbErr) {
      console.error("❌ Gagal simpan ke database:", dbErr);
    }

    //  Arahkan sesuai role
    if (detectedRole === "Student") {
      return res.redirect("/chat");
    } else if (["Teacher", "Manager"].includes(detectedRole)) {
      return res.redirect("/administrator");
    } else {
      return res.redirect("/chat");
    }

  } catch (err) {
    console.error("❌ Error login:", err);
    res.render("login", { error: "Terjadi kesalahan server." });
  }
};

// 🔹 Logout
export const handleLogout = (req, res) => {
  req.session.destroy(() => res.redirect("/"));
};

// 🔹 Halaman Chat
export const showChatPage = (req, res) => {
  res.render("chat", {
    fullname: req.session.fullname,
    username: req.session.username,
    nim: req.session.nim,
    userid: req.session.userid,
    token: req.session.token,
    courses: req.session.courses || [],
    roleMessage: req.session.detectedRole || "Unknown",
    profileImage: req.session.profileImage || "/default-avatar.png",
    messages: []
  });
};

// 🔹 Halaman Administrator
export const showAdminPage = (req, res) => {
  res.render("administrator", {
    fullname: req.session.fullname,
    username: req.session.username,
    nim: req.session.nim,
    courses: req.session.courses || [],
    roleMessage: req.session.detectedRole || "Unknown",
    profileImage: req.session.profileImage || "/default-avatar.png"
  });
};
