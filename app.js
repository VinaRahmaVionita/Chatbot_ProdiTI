import express from "express";
import bodyParser from "body-parser";
import session from "express-session";
import path from "path";
import { fileURLToPath } from "url";
import "./config/db.js";

// Import routes
import loginRoutes from "./routes/route_login.js";
import chatRoutes from "./routes/route_chat.js";
import adminRoutes from "./routes/route_admin.js";
import layananRoutes from "./routes/route_layanan.js";
import promptRoutes from "./routes/route_prompt.js";
import dokumenRoutes from "./routes/route_dokumen.js";

const app = express();
const PORT = process.env.PORT || 3000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ========================
// Middleware global
// ========================
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());

// Gunakan EJS sebagai template engine
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.static(path.join(__dirname, "public")));

// Session middleware
app.use(
  session({
    secret: "secretKey123",
    resave: false,
    saveUninitialized: true,
  })
);

// Folder public untuk file upload
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// ========================
// Routes utama
// ========================
app.use("/", loginRoutes);
app.use("/chat", chatRoutes);
app.use("/admin", adminRoutes);
app.use("/layanan", layananRoutes);
app.use("/prompt", promptRoutes);
app.use("/dokumen", dokumenRoutes);


// ========================
// Jalankan server
// ========================
app.listen(PORT, () => {
  console.log(`✅ Server berjalan di http://localhost:${PORT}`);
});
