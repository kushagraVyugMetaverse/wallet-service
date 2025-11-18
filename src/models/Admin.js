import mongoose, { model, Schema, Types } from "mongoose";
import mongooseDelete from "mongoose-delete";
import bcrypt from "bcrypt";

const schema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true },
    mobile: { type: Number, },
    password: { type: String },
    tempPasswordExpiresAt: { type: Date },
    active: { type: Boolean, default: true },
    role: {
      type: String,
      enum: ['admin', 'sub-admin'],
      required: true
    },
    sections: [String],
    department: { type: mongoose.Types.ObjectId, ref: "Department" },
    addedByAdmin: { type: Types.ObjectId, ref: 'Admin' }
  },
  { timestamps: true }
);


/**hash the password */
schema.pre("save", function (next) {
  if (!this.isModified("password")) return next();
  console.debug("pre save password");
  bcrypt.hash(this.password, 10, (error, hash) => {
    if (error) return next(error);
    this.password = hash;
    next();
  });
});

/**validate password */
schema.methods.comparePassword = bcrypt.compare;

schema.plugin(mongooseDelete);

const Admin = model("Admin", schema);

export default Admin;
