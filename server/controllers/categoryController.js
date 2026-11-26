import Category from "../models/Category.js";

export async function listCategories(_request, response) {
  const categories = await Category.find({ isActive: true })
    .select("name description icon subcategories")
    .sort({ name: 1 })
    .lean();
  return response.json({ categories });
}
