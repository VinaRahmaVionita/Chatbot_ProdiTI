import express from "express";
import bodyParser from "body-parser";
import loginRoutes from "./routes/route_login.js";
import dokumenRoutes from "./routes/dokumen.js"; // 🔹 Tambahan

const app = express();
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// 🔹 Folder uploads agar file bisa diakses lewat URL
app.use("/uploads", express.static("uploads"));

// 🔹 Gunakan route login yang sudah ada
app.use("/api", loginRoutes);

// 🔹 Tambahkan route dokumen
app.use("/dokumen", dokumenRoutes);

app.listen(3000, () => {
  console.log("✅ Server running on http://localhost:3000");
});
