import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { connectDB } from "../config/db.js";
import Category from "../models/Category.js";

const projectRoot = fileURLToPath(new URL("../../", import.meta.url));
dotenv.config({ path: path.join(projectRoot, ".env") });

const categories = [
  {
    name: "Electronics",
    description: "Devices and accessories for study and everyday use.",
    icon: "💻",
    subcategories: ["Laptops", "Mobiles", "Calculators", "Headphones", "Chargers", "Tablets"],
  },
  {
    name: "Books & Notes",
    description: "Textbooks, notes, and reading material.",
    icon: "📚",
    subcategories: ["Textbooks", "Semester Notes", "Reference Books", "Novels", "Competitive Exam Books"],
  },
  {
    name: "Accessories",
    description: "Useful personal accessories.",
    icon: "🎒",
    subcategories: ["Watches", "Bags", "Wallets", "Sunglasses"],
  },
  {
    name: "Clothing",
    description: "Clothing and footwear.",
    icon: "👕",
    subcategories: ["T-shirts", "Jackets", "Shoes", "Formal Wear"],
  },
  {
    name: "Stationery",
    description: "Supplies for classes and creative projects.",
    icon: "✏️",
    subcategories: ["Notebooks", "Pens", "Drawing Tools", "Art Supplies"],
  },
  {
    name: "Hostel Essentials",
    description: "Furniture, appliances, and other campus living essentials.",
    icon: "🛏️",
    subcategories: ["Furniture", "Appliances", "Kitchen Items", "Bedding", "Storage"],
  },
  {
    name: "Others",
    description: "Items that do not fit another category.",
    icon: "📦",
    subcategories: ["Miscellaneous"],
  },
];

async function seedCategories() {
  const connected = await connectDB();
  if (!connected) throw new Error("Set MONGODB_URI in .env before seeding categories.");

  for (const category of categories) {
    await Category.updateOne(
      { name: category.name },
      {
        $setOnInsert: {
          ...category,
          subcategories: category.subcategories.map((name) => ({ name })),
          isActive: true,
        },
      },
      { upsert: true, runValidators: true },
    );
  }
  console.log(`Category seed complete (${categories.length} categories). Existing categories were left unchanged.`);
}

seedCategories()
  .catch((error) => {
    console.error("Could not seed categories:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    const mongoose = await import("mongoose");
    await mongoose.default.disconnect();
  });
