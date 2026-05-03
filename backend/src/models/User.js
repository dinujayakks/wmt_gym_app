const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      default: null,
    },
    name: {
      type: String,
      default: "",
      trim: true,
    },
    googleId: {
      type: String,
      default: null,
      index: true,
    },
    authProvider: {
      type: String,
      enum: ["local", "google"],
      default: "local",
    },
    role: {
      type: String,
      enum: ["admin", "trainer", "member"],
      default: "member",
      index: true,
    },
    memberType: {
      type: String,
      enum: ["normal", "premium"],
      default: "normal",
    },
    gender: {
      type: String,
      enum: ["male", "female", null],
      default: null,
    },
    age: {
      type: Number,
      default: null,
      min: 10,
      max: 120,
    },
    height: {
      type: Number,
      default: null,
      min: 80,
      max: 260,
    },
    weight: {
      type: Number,
      default: null,
      min: 20,
      max: 350,
    },
    goals: {
      type: [String],
      default: [],
    },
    activityLevel: {
      type: String,
      enum: ["Beginner", "Intermediate", "Advanced", null],
      default: null,
    },
    mobile: {
      type: String,
      default: "",
      trim: true,
    },
    whatsapp: {
      type: String,
      default: "",
      trim: true,
    },
    onboardingCompleted: {
      type: Boolean,
      default: false,
    },
    onboardingCompletedAt: {
      type: Date,
      default: null,
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    verificationCode: {
      type: String,
      default: null,
    },
    verificationCodeExpiresAt: {
      type: Date,
      default: null,
    },
    resetCode: {
      type: String,
      default: null,
    },
    resetCodeExpiresAt: {
      type: Date,
      default: null,
    },
    specialization: {
      type: String,
      default: "",
      trim: true,
    },
    experienceLevel: {
      type: String,
      enum: ["Beginner", "Intermediate", "Advanced", null],
      default: null,
    },
    bio: {
      type: String,
      default: "",
      trim: true,
    },
    hourlyRate: {
      type: Number,
      default: null,
      min: 0,
    },
    points: {
      type: Number,
      default: 0,
      min: 0,
    },
    assignedTrainerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    totalLeaveBalance: {
      type: Number,
      default: 0,
      min: 0,
    },
    usedLeaveBalance: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);
