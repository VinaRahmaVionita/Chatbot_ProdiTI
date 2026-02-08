import fetch from "node-fetch";
import pool from "../config/db.js";
import fs from "fs";
import path from "path";

const MOODLE_BASE_URL = "https://pkbm.ilmuku.id";
const OPENROUTER_API_KEY = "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";

// =======================
// TAMPILKAN HALAMAN CHAT
// =======================
export const showChatRoom = async (req, res) => {
  const userid = req.session.userid;
  let profileImage = "/default-avatar.png";
  //objek
  let fullname = req.session.fullname || "User";

  // Ambil session dari query atau session server
  //property dan method
  let activeSession = req.query.session || req.session.activeSessionId;
  if (!activeSession) {
    activeSession = Date.now().toString();
    req.session.activeSessionId = activeSession;
  }

  try {
    // 🔹 Ambil profil Moodle 
    // akses database melalui fetch eksternal
    if (req.session.token) 
    {
      const response = await fetch
      (
        `${MOODLE_BASE_URL}/webservice/rest/server.php?wstoken=${req.session.token}&wsfunction=core_webservice_get_site_info&moodlewsrestformat=json`
      );

      const data = await response.json(); 
      if (data && data.userid) 
      {
        fullname = data.fullname || fullname;
        profileImage = data.userpictureurl
          ? data.userpictureurl
          : `${MOODLE_BASE_URL}/user/pix.php/${data.userid}/f1.jpg?token=${req.session.token}`;
      }
    }

    // 🔹 Ambil semua session milik user
    // distinct supaya tidak duplicate
    // akses database secara lansung
    const history = await pool.query(
      "SELECT DISTINCT session_id FROM chat WHERE user_id = $1 ORDER BY session_id DESC",
      [userid]
    );

    // 🔹 Ambil semua pesan dari session aktif
    let messages = [];
    if (activeSession) {
      const chatsResult = await pool.query(
        "SELECT * FROM chat WHERE user_id = $1 AND session_id = $2 ORDER BY created_at ASC",
        [userid, activeSession]
      );
      //property
      messages = chatsResult.rows;
      req.session.activeSessionId = activeSession;
    }

    // 🔹 Ambil semua prompt dari tabel prompts
    const promptsResult = await pool.query(
      "SELECT * FROM prompts ORDER BY id DESC LIMIT 10"
    );
    const prompts = promptsResult.rows;

    // 🔹 Kirim semua data ke EJS
    res.render("chat", {
      fullname,
      username: req.session.username,
      nim: req.session.nim,
      userid,
      token: req.session.token,
      roleMessage: req.session.detectedRole,
      profileImage,
      messages,
      history: history.rows,
      activeSession,
      prompts,
    });
  } catch (err) {
    console.error("❌ [CHAT ROOM] Gagal memuat chat:", err);
    res.status(500).send("Gagal memuat halaman chat.");
  }
};


// =============================
// KIRIM PESAN CHAT KE AI
// =============================
export const sendChatMessage = async (req, res) => {
  const { message, session_id } = req.body;
  const userid = req.session.userid;

  if (!message || message.trim() === "") {
    return res.status(400).json({ error: "Pesan tidak boleh kosong." });
  }

  if (!session_id) {
    return res.status(400).json({ error: "Session tidak ditemukan. Harap mulai chat baru." });
  }

  const currentSession = session_id;

  // 🔹 Gabungkan semua dokumen .txt
  let combinedContent = "";
  try {
    const docs = await pool.query("SELECT * FROM dokumen");
    for (const doc of docs.rows) {
      const filePath = path.join(process.cwd(), doc.file_path);
      if (fs.existsSync(filePath) && filePath.endsWith(".txt")) {
        combinedContent += `\n\n===== ${doc.nama_dokumen} =====\n${fs.readFileSync(filePath, "utf-8")}`;
      }
    }
  } catch (err) {
    console.error("❌ [DATA] Gagal membaca dokumen:", err);
  }

  try {
    // Ambil riwayat chat lama
    const previousChats = await pool.query(
      "SELECT sender, message FROM chat WHERE user_id = $1 AND session_id = $2 ORDER BY created_at ASC", 
      [userid, currentSession]
    );
    // Susun ulang ke format OpenRouter ai
    const chatHistory = previousChats.rows.map(c => ({
      role: c.sender === "user" ? "user" : "assistant", 
      content: c.message,
    }));

    chatHistory.push({ role: "user", content: message });

    // Simpan pesan user & ID
    const insertUser = await pool.query(
      "INSERT INTO chat (user_id, sender, message, session_id) VALUES ($1, $2, $3, $4) RETURNING id",
      [userid, "user", message, currentSession]
    );
    const userMsgId = insertUser.rows[0].id;

    // =======================================================
    // ==============   HITUNG WAKTU RESPON AI   =============
    // =======================================================
    const startTime = Date.now();
    console.log("⏳ [AI] Mengirim request ke OpenRouter...");
    // 🔹 Kirim ke OpenRouter
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "meta-llama/llama-3.3-70b-instruct:free",
        reasoning: { exclude: true },
        messages: [
          {
            role: "system",
            content:
              "Kamu adalah asisten AI untuk Program Studi Teknik Informatika. " +
              "Jawab hanya berdasarkan isi dokumen berikut:\n" +
              combinedContent +
              "\nJika pertanyaan tidak ada di dokumen, tidak terkait TI, atau out of topic, balas dengan: Maaf, saya tidak memiliki informasi tersebut. Saya adalah chatbot prodi TI. Silahkan tanya apa saja tentang kami, atau klik tombol yang anda tanyakan dibawah ini:",
          },
          ...chatHistory,
        ],
      }),
    });

    const data = await response.json();
    const endTime = Date.now();
    const durationSec = (endTime - startTime) / 1000;

    console.log(`⏱️ [AI] Lama respon model: ${durationSec.toFixed(2)} detik`);

    let botReply =
      data?.choices?.[0]?.message?.content || "Maaf, saya tidak bisa menjawab saat ini.";

    // 🔹 Bersihkan teks AI
    botReply = botReply.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();

    // 🔹 Jika bot merasa tidak punya jawaban → tampilkan bubble
    const isOutOfTopic = botReply.includes("Maaf, saya tidak memiliki informasi tersebut. Saya adalah chatbot prodi TI. Silahkan tanya apa saja tentang kami, atau klik tombol yang anda tanyakan dibawah ini:");

    // 🔹 Siapkan bubble suggestions jika out-of-topic
    let bubbleSuggestions = [];
    if (isOutOfTopic) {
      const prompts = await pool.query("SELECT id, pertanyaan FROM prompts ORDER BY id ASC");
      bubbleSuggestions = prompts.rows.map(p => ({
        id: p.id,
        prompt: p.pertanyaan   // kolomnya pertanyaan
      }));
    }

    // 🔹 Simpan balasan bot
    const insertBot = await pool.query(
      "INSERT INTO chat (user_id, sender, message, session_id) VALUES ($1, $2, $3, $4) RETURNING id",
      [userid, "bot", botReply, currentSession]
    );
    const botMsgId = insertBot.rows[0].id;

    // 🔹 Kirim hasil ke frontend
    res.json({
      success: true,
      user: { id: userMsgId, sender: "user", text: message },
      bot: { id: botMsgId, sender: "bot", text: botReply },
      session_id: currentSession,
      bubbleSuggestions: bubbleSuggestions // sekarang tidak undefined
    });

  } catch (err) {
    console.error("❌ [SEND CHAT] Gagal mengirim pesan:", err);
    res.status(500).json({ error: "Terjadi kesalahan saat memproses pesan." });
  }
};

// ========================
// HAPUS HISTORY CHAT
// ========================
export const deleteChatHistory = async (req, res) => {
  const { session_id } = req.body;
  const userid = req.session.userid;
  try {
    await pool.query("DELETE FROM chat WHERE user_id = $1 AND session_id = $2", [
      userid,
      session_id,
    ]);
    console.log("🗑️ [DELETE HISTORY] History dengan session", session_id, "dihapus.");
    res.json({ success: true });
  } catch (err) {
    console.error("❌ [DELETE HISTORY] Gagal hapus history:", err);
    res.status(500).json({ error: "Gagal menghapus riwayat chat." });
  }
};

// ============================
// TAMPILKAN HALAMAN HISTORY CHAT
// ============================
export const showChatHistory = async (req, res) => {
  const userId = req.session.userid;
  const fullname = req.session.fullname;
  const username = req.session.username;
  const profileImage = req.session.profileImage;

  try {
    // Ambil semua session milik user yg login
    const result = await pool.query(`
      SELECT s.session_id,
             (SELECT message 
              FROM chat m 
              WHERE m.session_id = s.session_id 
              ORDER BY created_at DESC 
              LIMIT 1) AS last_message,
             MAX(s.created_at) AS last_time
      FROM chat s
      WHERE s.user_id = $1
      GROUP BY s.session_id
      ORDER BY last_time DESC
    `, [userId]);

    res.render("history", {
      histories: result.rows
      , fullname, username, profileImage
    });
  } catch (err) {
    console.error("❌ [SHOW HISTORY] Gagal ambil riwayat chat:", err);
    res.status(500).send("Gagal mengambil riwayat chat.");
  }
};

// ============================
// CONTINUE CHAT - Lanjutkan sesi chat yang sudah ada
// ============================
export const continueChat = async (req, res) => {
  try {
    const session_id = req.query.session;
    const userId = req.session.userid;

    if (!session_id) {
      return res.redirect("/chat");
    }

    req.session.activeSessionId = session_id;

    // Ambil semua pesan chat
    const result = await pool.query(
      "SELECT * FROM chat WHERE user_id = $1 AND session_id = $2 ORDER BY created_at ASC",
      [userId, session_id]
    );

    // Ambil semua session milik user
    const history = await pool.query(
      "SELECT DISTINCT session_id FROM chat WHERE user_id = $1 ORDER BY session_id DESC",
      [userId]
    );

    // Ambil semua prompt dari tabel prompts
    const promptsResult = await pool.query("SELECT * FROM prompts ORDER BY id DESC LIMIT 10");
    const prompts = promptsResult.rows;

    // bubbleSuggestions untuk pesan bot yang out-of-topic
    const messagesWithBubbles = await Promise.all(
      result.rows.map(async (msg) => {
        if (
          msg.sender === "bot" &&
          msg.message.includes("Maaf, saya tidak memiliki informasi tersebut. Saya adalah chatbot prodi TI. Silahkan tanya apa saja tentang kami, atau klik tombol yang anda tanyakan dibawah ini:")
        ) {
          const promptsData = await pool.query("SELECT id, pertanyaan FROM prompts ORDER BY id ASC");
          return {
            ...msg,
            bubbleSuggestions: promptsData.rows.map((p) => ({
              id: p.id,
              prompt: p.pertanyaan,
            })),
          };
        }
        return { ...msg, bubbleSuggestions: [] };
      })
    );

    res.render("chat", {
      fullname: req.session.fullname || "User",
      username: req.session.username,
      nim: req.session.nim,
      userid: userId,
      token: req.session.token,
      roleMessage: req.session.detectedRole || "Student",
      profileImage: req.session.profileImage || "/default-avatar.png",
      messages: messagesWithBubbles,
      activeSession: session_id,
      history: history.rows || [],
      prompts,
    });
  } catch (err) {
    console.error("❌ [CONTINUE CHAT] Gagal melanjutkan chat:", err);
    res.status(500).send("Terjadi kesalahan saat melanjutkan chat.");
  }
};

// ============================
// New Chat - Mulai sesi chat baru
// ============================ 
export const newChat = async (req, res) => {
  try {
    const userId = req.session.userid;

    // Hapus session lama agar tidak ikut terbawa
    delete req.session.activeSessionId;

    // Buat session baru
    const newSession = Date.now().toString();
    req.session.activeSessionId = newSession;

    console.log(" [NEW CHAT] Session baru dibuat:", newSession, "untuk user:", userId);

    // Ambil data prompt & chat lama
    const [history, promptsResult] = await Promise.all([
      pool.query(
        "SELECT DISTINCT session_id FROM chat WHERE user_id = $1 ORDER BY session_id DESC",
        [userId]
      ),
      pool.query("SELECT * FROM prompts ORDER BY id DESC LIMIT 10")
    ]);

    const prompts = promptsResult.rows;

    //Kirim tampilan kosong tanpa pesan lama
    res.render("chat", {
      fullname: req.session.fullname || "User",
      username: req.session.username || "",
      nim: req.session.nim || "",
      userid: userId,
      token: req.session.token || "",
      roleMessage: req.session.detectedRole || "Student",
      profileImage: req.session.profileImage || "/default-avatar.png",
      messages: [], // ✅ kosong
      activeSession: newSession, // ✅ session baru
      history: history.rows || [],
      prompts,
    });
  } catch (err) {
    console.error("❌ [NEW CHAT] Gagal membuat chat baru:", err);
    res.status(500).send("Terjadi kesalahan saat memulai chat baru.");
  }
};

// ====================================
// TAMBAH / HAPUS FAVORIT
// ====================================
export const toggleFavorite = async (req, res) => {
  const { id } = req.body; // ambil id chat favorit 
  const userid = req.session.userid;

  try {
    // cek apakah data chat sesuai id & user
    const result = await pool.query(
      "SELECT id, is_favorite FROM chat WHERE id = $1 AND user_id = $2",
      [id, userid]
    );

    if (result.rows.length === 0) {
      console.warn(" [FAVORITE] Chat tidak ditemukan.");
      return res.status(404).json({ error: "Chat tidak ditemukan." });
    }

    const chat = result.rows[0];
    const newFav = !chat.is_favorite;

    await pool.query("UPDATE chat SET is_favorite = $1 WHERE id = $2", [newFav, chat.id]);
    console.log("[FAVORITE] Status favorit diubah:", newFav);

    res.json({ success: true, is_favorite: newFav });
  } catch (err) {
    console.error("❌ [FAVORITE] Gagal update favorit:", err);
    res.status(500).json({ error: "Gagal mengubah status favorit." });
  }
};

// ==========================================
// TAMPILKAN HALAMAN CHAT FAVORIT
// ==========================================
export const showFavoriteChats = async (req, res) => {
  const userId = req.session.userid;
  console.log("⭐ [FAVORITES] Ambil daftar favorit user:", userId);

  try {
    const result = await pool.query(
      "SELECT * FROM chat WHERE user_id = $1 AND is_favorite = true ORDER BY created_at DESC",
      [userId]
    );

    const favorites = result.rows;
    console.log("✅ [FAVORITES] Jumlah favorit:", favorites.length);

    res.render("favorites", {
      favorites,
      profileImage: req.session.profileImage || "/default-avatar.png",
      fullname: req.session.fullname || "Pengguna",
      username: req.session.username || "user",
    });
  } catch (err) {
    console.error("❌ [FAVORITES] Gagal ambil data:", err);
    res.status(500).send("Terjadi kesalahan saat mengambil data favorit.");
  }
};


export const logout = (req, res) => {
  // Hapus sesi user
  req.session.destroy((err) => {
    if (err) {
      console.error("Gagal logout:", err);
      return res.status(500).send("Terjadi kesalahan saat logout.");
    }
    res.clearCookie("connect.sid"); // opsional, hapus cookie session
    res.redirect("/login"); // arahkan ke halaman login
  });
};

