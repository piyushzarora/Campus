import { api } from "./api.js";

export async function fetchOwnListings(userId) {
  const { data } = await api.get(`/users/${userId}/listings`);
  return data.products;
}

export async function fetchOwnSoldListings(userId) {
  const { data } = await api.get(`/users/${userId}/sold`);
  return data.products;
}

export async function fetchPublicProfile(userId) {
  const { data } = await api.get(`/users/${userId}`);
  return data.user;
}

export async function fetchPublicListings(userId) {
  const { data } = await api.get(`/users/${userId}/listings`);
  return data.products;
}
