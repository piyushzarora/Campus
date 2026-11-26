import mongoose from "mongoose";

function getMongoUri() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri || uri.includes("YOUR_MONGODB_CONNECTION_STRING_HERE")) return null;
  return uri;
}

export function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}

export async function connectDB() {
  const uri = getMongoUri();
  if (!uri) {
    console.warn(
      "MongoDB is not configured. Copy the documented connection steps from .env.example into .env to enable database features.",
    );
    return false;
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10_000,
  });
  console.log("Connected to MongoDB");
  return true;
}
