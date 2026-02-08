// Middleware: memastikan user sudah login
export const isAuthenticated = (req, res, next) => {
  console.log("🟢 isAuthenticated, token:", req.session.token);
  if (!req.session.token) {
    return res.redirect("/");
  }
  next();
};

// Middleware: memastikan hanya Student yang bisa akses room chat
export const isStudent = (req, res, next) => {
  console.log("🟢 isStudent middleware dijalankan, role session:", req.session.detectedRole);
  const role = req.session.detectedRole?.toLowerCase();
  if (role === "teacher" || role === "manager") {
    console.log("🔵 Redirect ke admin");
    return res.redirect("/administrator");
  }
  if (role !== "student") {
    console.log("🔴 Akses ditolak");
    return res.status(403).render("unauthorized", {
      message: "Akses ditolak! Halaman ini hanya untuk Student.",
    });
  }
  next();
};


// Middleware: hanya untuk Teacher/Admin
export const isTeacher = (req, res, next) => {
  const role = req.session.detectedRole?.toLowerCase();
  if (role !== "teacher" && role !== "manager") {
    return res.status(403).render("unauthorized", {
      message: "Akses ditolak! Halaman ini hanya untuk Teacher/Admin.",
    });
  }
  next();
};
