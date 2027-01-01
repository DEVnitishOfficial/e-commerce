import mongoose, { type HydratedDocument, type InferSchemaType } from "mongoose";

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    // Full position in the menu, such as "men/clothing/kurtas". "Watches" can exist under both men and women.
    path: { type: String, required: true, unique: true },
    parentCategory: { type: mongoose.Schema.Types.ObjectId, ref: "categories" },
    level: { type: Number, required: true, min: 1, max: 3 },
  },
  { timestamps: true }
);

type Category = InferSchemaType<typeof categorySchema>;
type CategoryDocument = HydratedDocument<Category>;

export type { Category, CategoryDocument };
export default mongoose.model("categories", categorySchema);
