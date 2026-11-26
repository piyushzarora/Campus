import { api } from "./api.js";

export async function fetchProducts(params = {}) {
  const { data } = await api.get("/products", { params });
  return data;
}

export async function searchProducts(params = {}) {
  const { data } = await api.get("/search", { params });
  return data;
}

export async function fetchProduct(productId) {
  const { data } = await api.get(`/products/${productId}`);
  return data.product;
}

export async function fetchCategories() {
  const { data } = await api.get("/categories");
  return data.categories;
}

export async function createProduct(formData) {
  const { data } = await api.post("/products", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data.product;
}

export async function updateProductStatus(productId, status, buyerId) {
  const { data } = await api.patch(`/products/${productId}/status`, { status, buyerId });
  return data.product;
}
