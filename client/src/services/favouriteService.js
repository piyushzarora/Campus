import { api } from "./api.js";

export async function fetchFavouriteIds() {
  const { data } = await api.get("/favourites", { params: { idsOnly: true } });
  return data.productIds;
}

export async function fetchFavourites() {
  const { data } = await api.get("/favourites");
  return data.favourites;
}

export async function addFavourite(productId) {
  const { data } = await api.post(`/favourites/${productId}`);
  return data;
}

export async function removeFavourite(productId) {
  await api.delete(`/favourites/${productId}`);
}
