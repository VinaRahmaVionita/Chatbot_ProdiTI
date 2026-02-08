import express from "express";
import { showAdminPage, logoutAdmin } from "../controllers/controller_admin.js";

const router = express.Router();

router.get("/admin", showAdminPage);
router.get("/logout", logoutAdmin);

export default router;
