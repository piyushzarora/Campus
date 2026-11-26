import { Readable } from "node:stream";
import multer from "multer";
import { getCloudinary } from "../config/cloudinary.js";

const acceptedImageTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
const parseImages = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 5,
    fileSize: 2 * 1024 * 1024,
    fields: 12,
    parts: 17,
    fieldSize: 16 * 1024,
    fieldNameSize: 100,
  },
  fileFilter: (_request, file, callback) => {
    if (!acceptedImageTypes.has(file.mimetype)) {
      return callback(new Error("Upload JPEG, PNG, WebP, or AVIF images only."));
    }
    return callback(null, true);
  },
}).array("images", 5);

function uploadBuffer(file, { folder = "campus/listings", transformation } = {}) {
  return new Promise((resolve, reject) => {
    const cloudinary = getCloudinary();
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
        transformation: transformation || [
          { width: 1200, height: 1200, crop: "limit" },
          { quality: "auto", fetch_format: "auto" },
        ],
      },
      (error, result) => {
        if (error) return reject(error);
        return resolve({ url: result.secure_url, publicId: result.public_id });
      },
    );
    Readable.from([file.buffer]).pipe(stream);
  });
}

export async function deleteCloudinaryImages(images = []) {
  if (!images.length) return;
  try {
    const cloudinary = getCloudinary();
    await Promise.allSettled(images.map(({ publicId }) => cloudinary.uploader.destroy(publicId, { resource_type: "image" })));
  } catch {
    // Cleanup is best effort; Cloudinary credentials may have been removed after upload.
  }
}

export function uploadListingImages({ required = true } = {}) {
  return (request, response, next) => {
    parseImages(request, response, async (parseError) => {
      if (parseError) {
        const status = parseError.code === "LIMIT_FILE_SIZE" ? 413 : 400;
        return response.status(status).json({
          error: "InvalidImages",
          message: parseError.code === "LIMIT_FILE_SIZE"
            ? "Each image must be 2 MB or smaller. Compress the image and try again."
            : parseError.message,
        });
      }

      const files = request.files || [];
      if (required && files.length < 1) {
        return response.status(400).json({ error: "ImagesRequired", message: "Add at least one listing image." });
      }
      try {
        if (files.length && !process.env.CLOUDINARY_CLOUD_NAME) {
          return response.status(503).json({ error: "ImageUploadNotConfigured", message: "Image uploads are not configured. Follow the Cloudinary setup steps in .env.example." });
        }
        request.uploadedImages = [];
        for (const file of files) request.uploadedImages.push(await uploadBuffer(file));
        return next();
      } catch (error) {
        await deleteCloudinaryImages(request.uploadedImages);
        console.error("Cloudinary listing image upload failed:", error.message);
        return response.status(503).json({
          error: "ImageUploadFailed",
          message: error.message.includes("not configured")
            ? error.message
            : "We couldn’t upload your images right now. Please try again.",
        });
      }
    });
  };
}

const parseAvatar = multer({
  storage: multer.memoryStorage(),
  limits: { files: 1, fileSize: 2 * 1024 * 1024, fields: 12, parts: 13, fieldSize: 16 * 1024, fieldNameSize: 100 },
  fileFilter: (_request, file, callback) => callback(
    acceptedImageTypes.has(file.mimetype) ? null : new Error("Upload a JPEG, PNG, WebP, or AVIF profile photo."),
    acceptedImageTypes.has(file.mimetype),
  ),
}).single("avatar");

export function uploadProfileAvatar(request, response, next) {
  parseAvatar(request, response, async (parseError) => {
    if (parseError) {
      return response.status(parseError.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({
        error: "InvalidAvatar",
        message: parseError.code === "LIMIT_FILE_SIZE" ? "Profile photos must be 2 MB or smaller." : parseError.message,
      });
    }
    if (!request.file) return next();
    try {
      if (!process.env.CLOUDINARY_CLOUD_NAME) {
        return response.status(503).json({ error: "ImageUploadNotConfigured", message: "Image uploads are not configured. Follow the Cloudinary setup steps in .env.example." });
      }
      request.uploadedAvatar = await uploadBuffer(request.file, {
        folder: "campus/avatars",
        transformation: [{ width: 512, height: 512, crop: "limit", quality: "auto", fetch_format: "auto" }],
      });
      return next();
    } catch (error) {
      console.error("Cloudinary profile image upload failed:", error.message);
      return response.status(503).json({
        error: "ImageUploadFailed",
        message: error.message.includes("not configured") ? error.message : "We couldn’t upload your profile photo right now.",
      });
    }
  });
}

const parseChatImage = multer({
  storage: multer.memoryStorage(),
  limits: { files: 1, fileSize: 5 * 1024 * 1024, fields: 0, parts: 1 },
  fileFilter: (_request, file, callback) => callback(
    acceptedImageTypes.has(file.mimetype) ? null : new Error("Upload a JPEG, PNG, WebP, or AVIF image."),
    acceptedImageTypes.has(file.mimetype),
  ),
}).single("image");

export function uploadChatImage(request, response, next) {
  parseChatImage(request, response, async (parseError) => {
    if (parseError) {
      return response.status(parseError.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({
        error: "InvalidChatImage",
        message: parseError.code === "LIMIT_FILE_SIZE" ? "Chat images must be 5 MB or smaller." : parseError.message,
      });
    }
    if (!request.file) return response.status(400).json({ error: "ImageRequired", message: "Choose an image to send." });
    try {
      if (!process.env.CLOUDINARY_CLOUD_NAME) {
        return response.status(503).json({ error: "ImageUploadNotConfigured", message: "Image uploads are not configured. Follow the Cloudinary setup steps in .env.example." });
      }
      request.uploadedChatImage = await uploadBuffer(request.file, {
        folder: "campus/chat",
        transformation: [{ width: 1600, height: 1600, crop: "limit", quality: "auto", fetch_format: "auto" }],
      });
      return next();
    } catch (error) {
      console.error("Cloudinary chat image upload failed:", error.message);
      return response.status(503).json({ error: "ImageUploadFailed", message: "We couldn’t upload your image right now." });
    }
  });
}
