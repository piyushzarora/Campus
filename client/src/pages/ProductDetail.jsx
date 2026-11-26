import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Icon from "../components/common/Icon.jsx";
import FavouriteButton from "../components/product/FavouriteButton.jsx";
import ReportButton from "../components/common/ReportButton.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { createConversation } from "../services/chatService.js";
import { fetchProduct } from "../services/productService.js";
import { formatPrice, formatRelativeDate } from "../utils/dateFormatter.js";

const statusStyles = {
  Available: "bg-emerald-100 text-emerald-800",
  Reserved: "bg-amber-100 text-amber-900",
  Sold: "bg-slate-200 text-slate-700",
};

export default function ProductDetail() {
  const { productId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [product, setProduct] = useState(null);
  const [selectedImage, setSelectedImage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [startingChat, setStartingChat] = useState(false);
  const [chatError, setChatError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchProduct(productId)
      .then((item) => { if (active) setProduct(item); })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || "This listing couldn’t be found."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [productId]);

  if (loading) return <ProductDetailLoading />;
  if (error || !product) return <div className="mx-auto max-w-3xl rounded-[28px] border border-slate-200 bg-white px-6 py-16 text-center"><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500"><Icon name="box" size={26} /></span><h1 className="mt-5 text-2xl font-bold">Listing not available</h1><p className="mt-2 text-sm text-slate-500">{error || "This item may have been removed."}</p><Link to="/" className="mt-6 inline-flex items-center gap-2 rounded-full bg-campus-ink px-5 py-3 text-sm font-bold text-white"><Icon name="home" size={17} />Back to marketplace</Link></div>;

  const seller = product.sellerId || {};
  const images = product.images || [];
  const category = product.categoryId?.name || "Campus find";
  const unavailable = product.productStatus === "Sold" || product.isArchived;

  const askSeller = async () => {
    if (!user) {
      navigate("/login", { state: { from: { pathname: `/product/${product._id}` } } });
      return;
    }
    setStartingChat(true);
    setChatError("");
    try {
      const conversation = await createConversation(product._id);
      navigate(`/chat/${conversation._id}`);
    } catch (requestError) {
      setChatError(requestError.response?.data?.message || "This conversation couldn’t be started.");
    } finally {
      setStartingChat(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1180px]">
      <div className="mb-5 flex items-center justify-between gap-4">
        <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-campus-ink"><span aria-hidden="true">←</span>Back to finds</Link>
        <div className="flex items-center gap-2"><ReportButton targetType="Product" targetId={product._id} targetOwnerId={product.sellerId?._id} compact /><FavouriteButton productId={product._id} className="h-11 w-11" /></div>
      </div>
      <div className="grid overflow-hidden rounded-[30px] border border-slate-200 bg-white shadow-[0_20px_70px_rgba(20,30,48,0.07)] lg:grid-cols-[1.08fr_0.92fr]">
        <div className="bg-slate-100 p-3 sm:p-5">
          <div className="relative overflow-hidden rounded-[24px] bg-slate-200">
            {images[selectedImage] && <img src={images[selectedImage]} alt={`${product.title}, photo ${selectedImage + 1}`} className="aspect-[4/3.65] max-h-[670px] w-full object-cover" />}
            {product.listingType === "Donate" && <span className="absolute left-4 top-4 rounded-full bg-campus-lime px-4 py-2 text-xs font-extrabold text-campus-ink">FREE · DONATION</span>}
            {product.productStatus !== "Available" && <span className={`absolute right-4 top-4 rounded-full px-4 py-2 text-xs font-bold ${statusStyles[product.productStatus] || statusStyles.Sold}`}>{product.productStatus}</span>}
          </div>
          {images.length > 1 && <div className="mt-3 flex gap-2 overflow-x-auto">{images.map((image, index) => <button key={`${image}-${index}`} type="button" aria-label={`Show photo ${index + 1}`} aria-pressed={selectedImage === index} onClick={() => setSelectedImage(index)} className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 ${selectedImage === index ? "border-lime-500" : "border-transparent"}`}><img src={image} alt="" className="h-full w-full object-cover" /></button>)}</div>}
        </div>

        <div className="flex flex-col p-5 sm:p-8 lg:p-10">
          <div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-lime-100 px-3 py-1.5 text-xs font-bold text-lime-900">{category}</span><span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">{product.condition}</span><span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">{product.listingType === "Donate" ? "Donation" : "For sale"}</span></div>
          <h1 className="mt-5 text-3xl font-bold leading-tight tracking-[-0.05em] sm:text-4xl">{product.title}</h1>
          <p className="mt-4 text-3xl font-extrabold tracking-tight text-campus-ink">{product.listingType === "Donate" ? "FREE" : formatPrice(product.price)}</p>
          <div className="mt-4 flex items-center gap-3 text-xs text-slate-400"><span>{formatRelativeDate(product.createdAt)}</span><span aria-hidden="true">·</span><span>{Number(product.viewsCount || 0).toLocaleString("en-IN")} views</span></div>

          <div className="my-7 h-px bg-slate-100" />
          <h2 className="text-sm font-bold">About this item</h2>
          <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-600">{product.description}</p>

          <section className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5" aria-label="Seller details">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">Meet the seller</p>
            <div className="mt-3 flex items-center gap-3">
              {seller.profileImage ? <img src={seller.profileImage} alt="" referrerPolicy="no-referrer" className="h-12 w-12 rounded-full object-cover" /> : <span className="flex h-12 w-12 items-center justify-center rounded-full bg-lime-100 font-bold text-lime-900">{seller.name?.[0]?.toUpperCase() || "C"}</span>}
              <div className="min-w-0 flex-1"><Link to={`/user/${seller._id}`} className="block truncate text-sm font-bold hover:underline">{seller.name || "Campus seller"}{seller.verificationStatus === "Verified" && <span className="ml-1 text-blue-600" aria-label="Verified">✓</span>}</Link><p className="mt-1 truncate text-xs text-slate-500">{[seller.academicStatus, seller.department, seller.course].filter(Boolean).join(" · ") || "Campus community"}</p></div>
              <ReportButton targetType="User" targetId={seller._id} compact />
            </div>
          </section>

          {product.isArchived && <p className="mt-5 rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-600">This listing has been archived by the seller.</p>}
          {product.productStatus === "Sold" && <p className="mt-5 rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-600">This item has already found a new home.</p>}
          {product.productStatus === "Reserved" && <p className="mt-5 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">This item is currently reserved.</p>}
          {chatError && <p className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">{chatError}</p>}
          {!unavailable && <button type="button" disabled={startingChat} onClick={askSeller} className="mt-7 inline-flex min-h-13 items-center justify-center gap-2 rounded-full bg-campus-lime px-6 py-3 text-sm font-extrabold text-campus-ink transition hover:bg-lime-300 disabled:opacity-50">{startingChat ? "Opening chat…" : "Ask about this item"}<Icon name="arrow" size={18} /></button>}
          {unavailable && <Link to="/search" className="mt-7 inline-flex min-h-13 items-center justify-center gap-2 rounded-full border border-slate-200 px-6 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50">Find something similar<Icon name="search" size={17} /></Link>}
        </div>
      </div>
    </div>
  );
}

function ProductDetailLoading() {
  return <div className="mx-auto grid max-w-[1180px] overflow-hidden rounded-[30px] border border-slate-200 bg-white lg:grid-cols-2"><div className="aspect-[4/3.5] animate-pulse bg-slate-100" /><div className="space-y-4 p-7"><div className="h-5 w-1/3 animate-pulse rounded bg-slate-100" /><div className="h-10 w-4/5 animate-pulse rounded bg-slate-100" /><div className="h-8 w-1/3 animate-pulse rounded bg-slate-100" /><div className="h-40 animate-pulse rounded-2xl bg-slate-50" /></div></div>;
}
