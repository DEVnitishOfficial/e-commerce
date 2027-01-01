import mongoose, { type HydratedDocument, type InferSchemaType } from "mongoose";

const sizeSchema = new mongoose.Schema(
  { name: { type: String, required: true }, quantity: { type: Number, required: true, min: 0 } },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: { type: String, required: true },
    brand: { type: String, required: true },
    color: { type: String, required: true },
    imageUrl: { type: String, required: true },
    // More photos for the product page, shown after imageUrl.
    images: [String],
    // Whole rupees.
    price: { type: Number, required: true, min: 1 },
    discountedPrice: { type: Number, required: true, min: 1 },
    sizes: [sizeSchema],
    category: { type: mongoose.Schema.Types.ObjectId, ref: "categories", required: true },
    // Calculated by the product service so that products can be filtered by them.
    discountPercent: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 0 },
    // Kept up to date by the review service. The average is total / count.
    ratingTotal: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
    // Set instead of removing the product, because old orders still refer to it.
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

productSchema.index({ category: 1, discountedPrice: 1 });
productSchema.index({ discountedPrice: 1 });

type Product = InferSchemaType<typeof productSchema>;
type ProductDocument = HydratedDocument<Product>;

export type { Product, ProductDocument };
export default mongoose.model("products", productSchema);
