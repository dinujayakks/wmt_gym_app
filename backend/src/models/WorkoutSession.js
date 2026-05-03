const mongoose = require("mongoose");

const workoutSessionSchema = new mongoose.Schema(
  {
    memberId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    equipmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Equipment",
      required: false,
      default: null,
    },
    equipmentName: {
      type: String,
      default: "",
    },
    equipmentCategory: {
      type: String,
      enum: ["Cardio", "Strength", "Weights", "Flexibility", "Other"],
      default: "Other",
    },
    workoutPlanId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "WorkoutPlan",
      default: null,
      index: true,
    },
    planExerciseId: {
      type: String,
      default: null,
      index: true,
    },
    linkedExerciseName: {
      type: String,
      default: "",
      trim: true,
    },
    startTime: {
      type: Date,
      required: true,
      default: Date.now,
    },
    endTime: {
      type: Date,
      default: null,
    },
    durationMinutes: {
      type: Number,
      default: 0,
    },
    durationSeconds: {
      type: Number,
      default: 0,
    },
    performanceMetrics: {
      reps: {
        type: Number,
        default: null,
      },
      sets: {
        type: Number,
        default: null,
      },
      weight: {
        type: Number,
        default: null,
      },
      distance: {
        type: Number,
        default: null,
      },
      calories: {
        type: Number,
        default: null,
      },
      avgSpeed: {
        type: Number,
        default: null,
      },
      notes: {
        type: String,
        default: '',
        trim: true,
      },
      completionQuality: {
        type: String,
        enum: ['as_prescribed', 'partial', 'skipped', 'pain_stop'],
        default: 'as_prescribed',
      },
      difficultyRating: {
        type: Number,
        min: 1,
        max: 5,
        default: null,
      },
      discomfortLevel: {
        type: Number,
        min: 0,
        max: 5,
        default: null,
      },
      painNote: {
        type: String,
        default: '',
        trim: true,
        maxlength: 200,
      },
    },
    status: {
      type: String,
      enum: ["active", "completed", "paused"],
      default: "active",
    },
    frontendElapsedSeconds: {
      type: Number,
      default: null,
      description: "Duration in seconds tracked by the mobile app timer",
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("WorkoutSession", workoutSessionSchema);
