import mongoose from "mongoose";

const activityLogSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    action: {
      type: String,
      required: true,
      trim: true
    },

    details: {
      type: String,
      default: ""
    },

    endpoint: {
      type: String,
      default: ""
    },

    ipAddress: {
      type: String,
      default: ""
    }
  },
  {
    timestamps: true
  }
);

activityLogSchema.index({ user: 1, createdAt: -1 });

const ActivityLog = mongoose.model(
  "ActivityLog",
  activityLogSchema
);

export default ActivityLog;