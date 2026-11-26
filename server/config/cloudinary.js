import { v2 as cloudinary } from "cloudinary";

let configured = false;

export function isCloudinaryConfigured() {
  const values = [
    process.env.CLOUDINARY_CLOUD_NAME,
    process.env.CLOUDINARY_API_KEY,
    process.env.CLOUDINARY_API_SECRET,
  ];
  return values.every((value) => value?.trim() && !value.startsWith("YOUR_"));
}

export function getCloudinary() {
  if (!isCloudinaryConfigured()) {
    throw new Error(
      "Cloudinary uploads are not configured. Follow the Cloudinary setup steps in .env.example.",
    );
  }
  if (!configured) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
    });
    configured = true;
  }
  return cloudinary;
}

// Cloudinary upload credentials remain environment-only:
// 1. Create a Cloudinary account at https://cloudinary.com.
// 2. Copy the cloud name, API key, and API secret from the Dashboard.
// 3. Put those values in the matching CLOUDINARY_* fields in the root .env file.
// 4. Restart the API. Never paste the API secret into client code.
