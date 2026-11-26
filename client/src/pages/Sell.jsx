import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Icon from "../components/common/Icon.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { createProduct, fetchCategories } from "../services/productService.js";
import { formatPrice } from "../utils/dateFormatter.js";
import { compressListingImage } from "../utils/imageCompression.js";
import { api } from "../services/api.js";

const steps = ["Choose type", "Add details", "Preview & publish"];

export default function Sell() {
  const { user, refreshAuth } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [listingType, setListingType] = useState("Sell");
  const [form, setForm] = useState({ title: "", description: "", categoryId: "", subcategoryId: "", price: "", condition: "Good" });
  const [images, setImages] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [compressing, setCompressing] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState("");
  const [cloudinaryConfigured, setCloudinaryConfigured] = useState(null);
  const [draggedIndex, setDraggedIndex] = useState(null);
  const previewUrls = useRef(new Set());

  const selectedCategory = categories.find((category) => category._id === form.categoryId);
  const selectedSubcategory = selectedCategory?.subcategories?.find((item) => item._id === form.subcategoryId);
  const categoryLabel = useMemo(() => selectedCategory?.name || "Choose a category", [selectedCategory]);

  useEffect(() => {
    let active = true;
    fetchCategories()
      .then((items) => { if (active) setCategories(items); })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || "Categories couldn’t be loaded."); })
      .finally(() => { if (active) setLoadingCategories(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    api.get("/auth/status").then(({ data }) => { if (active) setCloudinaryConfigured(data.cloudinaryConfigured); }).catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => () => {
    for (const url of previewUrls.current) URL.revokeObjectURL(url);
    previewUrls.current.clear();
  }, []);

  const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  const addFiles = async (fileList) => {
    const selected = Array.from(fileList || []);
    if (!selected.length) return;
    if (images.length + selected.length > 5) {
      setError("Add up to 5 images for one listing.");
      return;
    }
    setError("");
    setCompressing(true);
    const nextImages = [];
    for (const file of selected) {
      try {
        const compressed = await compressListingImage(file);
        const preview = URL.createObjectURL(compressed);
        previewUrls.current.add(preview);
        nextImages.push({ id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`, file: compressed, preview });
      } catch (compressionError) {
        setError(compressionError.message);
      }
    }
    setImages((current) => [...current, ...nextImages]);
    setCompressing(false);
  };

  const removeImage = (id) => {
    setImages((current) => {
      const removed = current.find((image) => image.id === id);
      if (removed) {
        URL.revokeObjectURL(removed.preview);
        previewUrls.current.delete(removed.preview);
      }
      return current.filter((image) => image.id !== id);
    });
  };

  const reorderImages = (fromIndex, toIndex) => {
    if (fromIndex === null || toIndex === null || fromIndex === toIndex) return;
    setImages((current) => {
      const reordered = [...current];
      const [moving] = reordered.splice(fromIndex, 1);
      reordered.splice(toIndex, 0, moving);
      return reordered;
    });
  };

  const goToPreview = (event) => {
    event.preventDefault();
    if (!images.length) {
      setError("Add at least one photo to continue.");
      return;
    }
    setError("");
    setStep(3);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const publish = async () => {
    setError("");
    setPublishing(true);
    try {
      const body = new FormData();
      body.append("listingType", listingType);
      body.append("title", form.title.trim());
      body.append("description", form.description.trim());
      body.append("categoryId", form.categoryId);
      body.append("subcategoryId", form.subcategoryId);
      body.append("condition", form.condition);
      if (listingType === "Sell") body.append("price", form.price);
      images.forEach(({ file }) => body.append("images", file));
      const product = await createProduct(body);
      await refreshAuth();
      navigate(`/product/${product._id}`, { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Your listing couldn’t be published. Please try again.");
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-xs font-bold uppercase tracking-[0.2em] text-lime-700">Give good things another go</p><h1 className="mt-2 text-3xl font-bold tracking-[-0.05em] sm:text-4xl">Create a listing</h1></div>
        <p className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-slate-500 shadow-sm">{user?.activeListingsCount ?? 0} of 20 active listings</p>
      </div>

      <div className="mb-5 grid grid-cols-3 gap-2 sm:gap-3" aria-label="Listing steps">
        {steps.map((label, index) => {
          const number = index + 1;
          const active = number === step;
          const complete = number < step;
          return <div key={label} className={`flex items-center gap-2 rounded-2xl border px-3 py-3 text-xs font-semibold sm:gap-3 sm:px-4 sm:text-sm ${active ? "border-campus-ink bg-campus-ink text-white" : complete ? "border-lime-200 bg-lime-50 text-lime-900" : "border-slate-200 bg-white text-slate-400"}`}><span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] ${active ? "bg-campus-lime text-campus-ink" : complete ? "bg-lime-200" : "bg-slate-100"}`}>{complete ? "✓" : number}</span><span className="leading-tight">{label}</span></div>;
        })}
      </div>

      <section className="overflow-hidden rounded-[30px] border border-slate-200 bg-white shadow-[0_18px_60px_rgba(20,30,48,0.06)]">
        {step === 1 && <TypeStep listingType={listingType} setListingType={setListingType} onContinue={() => setStep(2)} />}
        {step === 2 && (
          <form onSubmit={goToPreview} className="p-5 sm:p-8 lg:p-10">
            <SectionHeading eyebrow="Step 2" title="Tell us about your item" body="A clear photo and a few honest details help it find the right person." />

            <div className="mt-7">
              <span className="text-sm font-semibold text-slate-700">Photos * <span className="font-normal text-slate-400">({images.length}/5 · compressed to max 1 MB and 1200 px)</span></span>
              <label
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => { event.preventDefault(); addFiles(event.dataTransfer.files); }}
                className="mt-2 flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 px-5 py-6 text-center transition hover:border-lime-400 hover:bg-lime-50/50"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-lime-100 text-lime-800"><Icon name="plus" size={22} /></span>
                <span className="mt-3 text-sm font-bold text-slate-800">{compressing ? "Compressing photos…" : "Drop photos here or browse"}</span>
                <span className="mt-1 text-xs text-slate-400">JPEG, PNG, WebP, or AVIF · up to 5 images</span>
                <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple className="sr-only" disabled={compressing || images.length >= 5} onChange={(event) => { addFiles(event.target.files); event.target.value = ""; }} />
              </label>
              {images.length > 0 && <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">{images.map((image, index) => <div key={image.id} draggable onDragStart={() => setDraggedIndex(index)} onDragEnd={() => setDraggedIndex(null)} onDragOver={(event) => event.preventDefault()} onDrop={() => { reorderImages(draggedIndex, index); setDraggedIndex(null); }} className={`relative overflow-hidden rounded-2xl border bg-white ${draggedIndex === index ? "border-lime-400 opacity-60" : "border-slate-200"}`}>
                <img src={image.preview} alt={`Listing photo ${index + 1}`} className="aspect-square w-full object-cover" />
                {index === 0 && <span className="absolute bottom-2 left-2 rounded-full bg-campus-ink/80 px-2 py-1 text-[10px] font-bold text-white">Cover</span>}
                <button type="button" aria-label={`Remove photo ${index + 1}`} onClick={() => removeImage(image.id)} className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-slate-700 shadow"><Icon name="close" size={16} /></button>
                <div className="absolute bottom-2 right-2 flex gap-1">
                  <button type="button" aria-label={`Move photo ${index + 1} earlier`} disabled={index === 0} onClick={() => reorderImages(index, index - 1)} className="flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-xs font-bold text-slate-700 shadow disabled:opacity-40">‹</button>
                  <button type="button" aria-label={`Move photo ${index + 1} later`} disabled={index === images.length - 1} onClick={() => reorderImages(index, index + 1)} className="flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-xs font-bold text-slate-700 shadow disabled:opacity-40">›</button>
                </div>
              </div>)}</div>}
            </div>

            <div className="mt-7 grid gap-5 sm:grid-cols-2">
              <label className="block text-sm font-semibold text-slate-700 sm:col-span-2">Title *
                <input name="title" value={form.title} onChange={update} required maxLength={100} className="form-control mt-2" placeholder="e.g. Casio scientific calculator" />
                <span className="mt-1 block text-right text-xs font-normal text-slate-400">{form.title.length}/100</span>
              </label>
              <label className="block text-sm font-semibold text-slate-700 sm:col-span-2">Description *
                <textarea name="description" value={form.description} onChange={update} required maxLength={1000} className="form-control mt-2 min-h-32 resize-y" placeholder="Describe the item, its condition, any defects, and why you’re passing it along." />
                <span className="mt-1 block text-right text-xs font-normal text-slate-400">{form.description.length}/1000</span>
              </label>
              <label className="block text-sm font-semibold text-slate-700">Category *
                <select name="categoryId" value={form.categoryId} onChange={(event) => setForm((current) => ({ ...current, categoryId: event.target.value, subcategoryId: "" }))} required className="form-control mt-2" disabled={loadingCategories}>
                  <option value="">{loadingCategories ? "Loading categories…" : "Choose a category"}</option>
                  {categories.map((category) => <option value={category._id} key={category._id}>{category.name}</option>)}
                </select>
              </label>
              <label className="block text-sm font-semibold text-slate-700">Subcategory *
                <select name="subcategoryId" value={form.subcategoryId} onChange={update} required className="form-control mt-2" disabled={!selectedCategory}>
                  <option value="">Choose a subcategory</option>
                  {selectedCategory?.subcategories?.map((subcategory) => <option value={subcategory._id} key={subcategory._id}>{subcategory.name}</option>)}
                </select>
              </label>
              {listingType === "Sell" && <label className="block text-sm font-semibold text-slate-700">Price (₹) *
                <input name="price" type="number" min="1" max="10000000" step="1" value={form.price} onChange={update} required className="form-control mt-2" placeholder="Enter your price" />
              </label>}
              <label className="block text-sm font-semibold text-slate-700">Condition *
                <select name="condition" value={form.condition} onChange={update} required className="form-control mt-2">
                  {['New', 'Like New', 'Good', 'Fair'].map((condition) => <option value={condition} key={condition}>{condition}</option>)}
                </select>
              </label>
            </div>

            {error && <ErrorMessage message={error} />}
            <div className="mt-8 flex flex-col-reverse justify-between gap-3 border-t border-slate-100 pt-5 sm:flex-row">
              <button type="button" onClick={() => { setError(""); setStep(1); }} className="rounded-full border border-slate-200 px-5 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50">Back</button>
              <button type="submit" disabled={compressing || loadingCategories} className="inline-flex items-center justify-center gap-2 rounded-full bg-campus-ink px-6 py-3 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50">Preview listing<Icon name="arrow" size={17} /></button>
            </div>
          </form>
        )}
        {step === 3 && (
          <div className="p-5 sm:p-8 lg:p-10">
            <SectionHeading eyebrow="Step 3" title="Look it over before it goes live" body="Your listing will appear like this in the campus feed." />
            <div className="mx-auto mt-7 max-w-sm overflow-hidden rounded-[26px] border border-slate-200 bg-white shadow-[0_14px_40px_rgba(20,30,48,0.1)]">
              <div className="relative aspect-[4/4.1] bg-slate-100"><img src={images[0]?.preview} alt={form.title} className="h-full w-full object-cover" />{listingType === "Donate" && <span className="absolute left-3 top-3 rounded-full bg-campus-lime px-3 py-1.5 text-xs font-bold">FREE</span>}<span className="absolute right-3 top-3 rounded-full bg-white px-3 py-1.5 text-xs font-bold">{form.condition}</span></div>
              <div className="p-5"><p className="text-xs font-semibold text-lime-700">{categoryLabel}{selectedSubcategory ? ` · ${selectedSubcategory.name}` : ""}</p><h3 className="mt-2 text-lg font-bold leading-6">{form.title || "Your item title"}</h3><p className="mt-2 line-clamp-3 text-sm leading-5 text-slate-500">{form.description || "Your item details will appear here."}</p><p className="mt-4 text-xl font-extrabold">{listingType === "Donate" ? "FREE" : formatPrice(Number(form.price))}</p><div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-lime-100 text-xs font-bold text-lime-900">{user?.name?.[0]?.toUpperCase() || "C"}</span><span className="text-xs font-semibold text-slate-600">{user?.name || "Your campus profile"}</span></div></div>
            </div>
            <div className={`mt-6 rounded-2xl border px-4 py-3 text-xs leading-5 ${cloudinaryConfigured === false ? "border-amber-200 bg-amber-50 text-amber-950" : "border-lime-200 bg-lime-50 text-lime-900"}`}>{cloudinaryConfigured === false ? "Image hosting is not configured yet. Add the CLOUDINARY_* values from .env.example to the project root .env file before publishing." : "Images are compressed before upload and stored securely when you publish."}</div>
            {error && <ErrorMessage message={error} />}
            <div className="mt-8 flex flex-col-reverse justify-between gap-3 border-t border-slate-100 pt-5 sm:flex-row">
              <button type="button" disabled={publishing} onClick={() => { setError(""); setStep(2); }} className="rounded-full border border-slate-200 px-5 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Edit details</button>
              <button type="button" disabled={publishing} onClick={publish} className="inline-flex items-center justify-center gap-2 rounded-full bg-campus-lime px-6 py-3 text-sm font-extrabold text-campus-ink shadow-sm transition hover:bg-lime-300 disabled:cursor-wait disabled:opacity-60">{publishing ? "Publishing…" : "Publish listing"}<Icon name="arrow" size={17} /></button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function TypeStep({ listingType, setListingType, onContinue }) {
  return (
    <div className="p-5 sm:p-8 lg:p-10">
      <SectionHeading eyebrow="Step 1" title="What would you like to do?" body="Either way, a good item gets another story." />
      <div className="mt-7 grid gap-4 sm:grid-cols-2">
        {[
          { type: "Sell", title: "Sell an item", body: "Set a price and find someone who needs it.", icon: "₹", color: "from-amber-100 to-orange-50" },
          { type: "Donate", title: "Give it away", body: "Pass it on for free to someone on campus.", icon: "♡", color: "from-lime-100 to-emerald-50" },
        ].map((option) => <button type="button" key={option.type} onClick={() => setListingType(option.type)} className={`group rounded-[24px] border p-5 text-left transition sm:p-6 ${listingType === option.type ? "border-campus-ink bg-slate-50 ring-2 ring-campus-ink" : "border-slate-200 hover:border-lime-300 hover:bg-lime-50/40"}`}>
          <span className={`flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${option.color} text-2xl font-black text-campus-ink`}>{option.icon}</span>
          <span className="mt-5 flex items-center justify-between text-lg font-bold tracking-tight">{option.title}<span className={`flex h-5 w-5 items-center justify-center rounded-full border ${listingType === option.type ? "border-campus-ink bg-campus-ink text-campus-lime" : "border-slate-300"}`}>{listingType === option.type && <span className="text-[10px]">✓</span>}</span></span>
          <span className="mt-2 block text-sm leading-5 text-slate-500">{option.body}</span>
        </button>)}
      </div>
      <div className="mt-8 flex justify-end border-t border-slate-100 pt-5"><button type="button" onClick={onContinue} className="inline-flex items-center gap-2 rounded-full bg-campus-ink px-6 py-3 text-sm font-bold text-white hover:bg-slate-800">Continue<Icon name="arrow" size={17} /></button></div>
    </div>
  );
}

function SectionHeading({ eyebrow, title, body }) {
  return <div><p className="text-xs font-bold uppercase tracking-[0.2em] text-lime-700">{eyebrow}</p><h2 className="mt-2 text-2xl font-bold tracking-[-0.045em] sm:text-3xl">{title}</h2><p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">{body}</p></div>;
}

function ErrorMessage({ message }) {
  return <p className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">{message}</p>;
}
