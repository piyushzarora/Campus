import { Link } from "react-router-dom";
import Icon from "../common/Icon.jsx";
import FavouriteButton from "./FavouriteButton.jsx";
import { formatPrice, formatRelativeDate } from "../../utils/dateFormatter.js";

const statusStyles = {
  Available: "bg-emerald-100 text-emerald-800",
  Reserved: "bg-amber-100 text-amber-900",
  Sold: "bg-slate-200 text-slate-700",
  Unavailable: "bg-slate-200 text-slate-600",
};

export default function ProductCard({ product, onFavouriteChanged }) {
  const seller = product.sellerId || {};
  const category = product.categoryId?.name || "Campus find";
  const image = product.images?.[0];
  const unavailable = product.isUnavailable || product.productStatus === "Unavailable";
  const ProductLink = unavailable ? "div" : Link;
  const productLinkProps = unavailable ? {} : { to: `/product/${product._id}` };
  const statusClass = statusStyles[product.productStatus] || statusStyles.Available;

  return (
    <article className="group min-w-0 overflow-hidden rounded-[24px] border border-slate-200/80 bg-white shadow-[0_8px_28px_rgba(20,30,48,0.045)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_18px_42px_rgba(20,30,48,0.11)]">
      <div className="relative aspect-[4/4.35] overflow-hidden bg-slate-100">
        <ProductLink {...productLinkProps} className="block h-full" aria-label={unavailable ? undefined : `View ${product.title}`}>
          {image ? (
            <img src={image} alt={product.title} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" />
          ) : (
            <div className="flex h-full items-center justify-center text-slate-300"><Icon name="box" size={44} /></div>
          )}
        </ProductLink>
        <FavouriteButton productId={product._id} unavailable={unavailable} onChanged={onFavouriteChanged} className="absolute right-3 top-12 z-10" />
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute left-3 top-3 flex flex-wrap gap-2">
            <span className="rounded-full bg-white/95 px-3 py-1.5 text-[11px] font-bold text-slate-800 shadow-sm">{product.condition}</span>
            {product.listingType === "Donate" && <span className="rounded-full bg-lime-300 px-3 py-1.5 text-[11px] font-bold text-campus-ink shadow-sm">FREE</span>}
          </div>
          <span className={`absolute right-3 top-3 rounded-full px-3 py-1.5 text-[11px] font-bold shadow-sm ${statusClass}`}>{product.productStatus}</span>
          <span className="absolute bottom-3 left-3 rounded-full bg-campus-ink/80 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur">{category}</span>
        </div>
      </div>
      <ProductLink {...productLinkProps} className="block">
        <div className="p-4 sm:p-4.5">
          <h3 className="line-clamp-2 min-h-11 text-[15px] font-bold leading-5 tracking-[-0.02em] text-slate-900">{product.title}</h3>
          <div className="mt-2 flex items-center justify-between gap-2">
            <p className="text-lg font-extrabold tracking-tight text-campus-ink">{product.listingType === "Donate" ? "FREE" : formatPrice(product.price)}</p>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400"><Icon name="eye" size={14} />{Number(product.viewsCount || 0).toLocaleString("en-IN")}</span>
          </div>
          <div className="mt-4 flex min-w-0 items-center gap-2.5 border-t border-slate-100 pt-3">
            {seller.profileImage ? (
              <img src={seller.profileImage} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-8 w-8 shrink-0 rounded-full object-cover" />
            ) : (
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lime-100 text-xs font-bold text-lime-800">{seller.name?.[0]?.toUpperCase() || "C"}</span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-bold text-slate-700">{seller.name || "Campus seller"}{seller.verificationStatus === "Verified" && <span className="ml-1 text-blue-600" aria-label="Verified seller">✓</span>}</span>
              <span className="mt-0.5 block truncate text-[10px] text-slate-400">{seller.academicStatus || "Community"}{seller.department ? ` · ${seller.department}` : ""} · {formatRelativeDate(product.createdAt)}</span>
            </span>
          </div>
        </div>
      </ProductLink>
    </article>
  );
}
