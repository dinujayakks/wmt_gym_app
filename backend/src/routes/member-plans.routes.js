const express = require("express");
const router = express.Router();
const memberPlansController = require("../controllers/member-plans.controller");
const { protect, requireAdmin, requireTrainer } = require("../middleware/auth.middleware");

// Admin / Trainer views
router.get("/", protect, requireTrainer, memberPlansController.getMembers);
router.get("/analytics", protect, requireTrainer, memberPlansController.getTrainerAnalytics);
router.get("/:memberId", protect, requireTrainer, memberPlansController.getMemberProfile);

module.exports = router;
