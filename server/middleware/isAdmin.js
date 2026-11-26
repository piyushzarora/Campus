export default function isAdmin(request, response, next) {
  if (!request.authUser?.isAdmin) {
    return response.status(403).json({ error: "AdminRequired", message: "You do not have permission to manage this area." });
  }
  return next();
}
