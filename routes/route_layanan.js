import express from "express";
import multer from "multer";
import path from "path";
import {
  getAllDokumen,
  addDokumen,
  updateDokumen,
  deleteDokumen,
  searchDokumen,
} from "../controllers/controller_layanan.js";

const router = express.Router();

// Upload config
// Menentukan folder penyimpanan file (uploads/)
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "uploads"),
  filename: (req, file, cb) =>
    cb(null, Date.now() + path.extname(file.originalname)),
});

// Validasi Ekstensi File
const fileFilter = (req, file, cb) => {
  const allowedExt = [".txt", ".docx", ".pdf"];
  const ext = path.extname(file.originalname).toLowerCase();

  if (!allowedExt.includes(ext)) {
    return cb(
      new Error("Format file tidak didukung! Hanya .txt, .docx, dan .pdf."),
      false
    );
  }

  cb(null, true);
};

// Multer with filter
const upload = multer({
  storage, //menyimpan ke folder uploads
  fileFilter, //validasi ekstensi file
});

router.get("/data-layanan", getAllDokumen);

/* =======================================================
  ROUTE TAMBAH (DENGAN ERROR HANDLING)
======================================================= */
router.post(
  "/tambah",
  (req, res, next) => {
    upload.single("file")(req, res, function (err) {
      if (err) {
        return res.render("layanan", {
          dokumen: [],
          fullname: req.session.fullname,
          username: req.session.username,
          profileImage: req.session.profileImage,
          error: err.message,
          keyword: "" 
        });

      }
      next();
    });
  },
  addDokumen
);

/* =======================================================
   ROUTE EDIT (DENGAN ERROR HANDLING)
======================================================= */
router.post(
  "/edit/:id",
  (req, res, next) => {
    upload.single("file")(req, res, function (err) {
      if (err) {
        return res.render("layanan", {
          dokumen: [],
          fullname: req.session.fullname,
          username: req.session.username,
          profileImage: req.session.profileImage,
          error: err.message,
          keyword: "" 
        });
      }
      next();
    });
  },
  updateDokumen
);

router.get("/hapus/:id", deleteDokumen);
router.get("/search", searchDokumen);

export default router;
