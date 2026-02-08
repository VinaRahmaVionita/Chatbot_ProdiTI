import express from "express";
import {
  getAllPrompt,
  addPrompt,
  editPrompt,
  deletePrompt,
} from "../controllers/controller_prompt.js";

const router = express.Router();

// CRUD Prompt
router.get("/", getAllPrompt);
router.post("/add", addPrompt);
router.post("/edit/:id", editPrompt);
router.get("/delete/:id", deletePrompt);

export default router;
