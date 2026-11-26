const MAX_IMAGE_BYTES = 1_000_000;
const MAX_IMAGE_DIMENSION = 1200;
const acceptedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

export async function compressListingImage(file) {
  if (!acceptedTypes.has(file.type)) {
    throw new Error("Choose a JPEG, PNG, WebP, or AVIF image.");
  }

  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const ratio = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
  canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) {
    bitmap.close();
    throw new Error("Your browser couldn’t prepare this image. Try another image.");
  }
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  for (const quality of [0.88, 0.78, 0.68, 0.58, 0.48]) {
    const compressed = await canvasToBlob(canvas, quality);
    if (compressed.size <= MAX_IMAGE_BYTES) {
      const safeName = file.name.replace(/\.[^.]+$/, "") || "campus-item";
      return new File([compressed], `${safeName}.jpg`, { type: "image/jpeg", lastModified: Date.now() });
    }
  }
  throw new Error("This image is still larger than 1 MB after compression. Choose a smaller image.");
}

function canvasToBlob(canvas, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Your browser couldn’t compress this image."));
    }, "image/jpeg", quality);
  });
}
