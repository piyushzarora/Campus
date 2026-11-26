import { api } from "./api.js";

export async function fetchAdminStats() { return (await api.get("/admin/stats")).data.stats; }
export async function fetchVerifications() { return (await api.get("/admin/verifications")).data.users; }
export async function decideVerification(userId, status, note = "") { return (await api.patch(`/admin/verifications/${userId}`, { status, note })).data.user; }
export async function fetchReports(status = "Open") { return (await api.get("/admin/reports", { params: { status } })).data.reports; }
export async function reviewReport(reportId, action, adminNote = "") { return (await api.patch(`/admin/reports/${reportId}`, { action, adminNote })).data.report; }
export async function searchUsers(params = {}) { return (await api.get("/admin/users", { params })).data.users; }
export async function setUserAccountStatus(userId, status) { return (await api.patch(`/admin/users/${userId}/status`, { status })).data.user; }
export async function fetchAdminCategories() { return (await api.get("/admin/categories")).data.categories; }
export async function createCategory(category) { return (await api.post("/admin/categories", category)).data.category; }
export async function updateCategory(categoryId, category) { return (await api.put(`/admin/categories/${categoryId}`, category)).data.category; }
export async function addSubcategory(categoryId, name) { return (await api.post(`/admin/categories/${categoryId}/subcategories`, { name })).data.category; }
export async function updateSubcategory(categoryId, subcategoryId, name) { return (await api.put(`/admin/categories/${categoryId}/subcategories/${subcategoryId}`, { name })).data.category; }
export async function removeSubcategory(categoryId, subcategoryId) { return (await api.delete(`/admin/categories/${categoryId}/subcategories/${subcategoryId}`)).data.category; }
