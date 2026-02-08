import express from 'express';
import multer from 'multer';
import path from 'path';
import db from '../db.js';

const router = express.Router();

// Folder penyimpanan file
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

// Hanya izinkan PDF dan DOCX
const fileFilter = (req, file, cb) => {
  const allowedTypes = [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Hanya file PDF atau DOCX yang diperbolehkan!'), false);
  }
};

const upload = multer({ storage, fileFilter });

// === ROUTE UPLOAD DOKUMEN ===
router.post('/upload', upload.single('dokumen'), async (req, res) => {
  try {
    const { nama_dokumen, deskripsi } = req.body;
    const file_path = req.file.path.replace(/\\/g, '/'); // untuk Windows

    await db.query(
      `INSERT INTO dokumen (nama_dokumen, deskripsi, file_path)
       VALUES ($1, $2, $3)`,
      [nama_dokumen, deskripsi, file_path]
    );

    res.json({ success: true, message: 'Dokumen berhasil diunggah!' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Gagal upload dokumen' });
  }
});

export default router;
