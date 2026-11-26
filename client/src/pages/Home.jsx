import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Icon from "../components/common/Icon.jsx";
import ProductCard from "../components/product/ProductCard.jsx";
import { fetchProducts } from "../services/productService.js";

const categories = ["All finds", "Electronics", "Books & Notes", "Accessories", "Clothing", "Stationery", "Hostel", "Free items"];

export default function Home() {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const loadMoreRef = useRef(null);

  const loadPage = useCallback(async (page, append = false) => {
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError("");
    try {
      const result = await fetchProducts({ page, limit: 20, sort: "newest" });
      setProducts((current) => append ? [...current, ...result.products] : result.products);
      setPagination(result.pagination);
    } catch (loadError) {
      setError(loadError.response?.data?.message || "We couldn’t load listings. Please try again.");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => { loadPage(1); }, [loadPage]);

  useEffect(() => {
    const sentinel = loadMoreRef.current;
    if (!sentinel || !pagination?.hasNextPage || loading || loadingMore) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) loadPage(pagination.page + 1, true);
    }, { rootMargin: "500px 0px" });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [pagination, loading, loadingMore, loadPage]);

  return (
    <div>
      <section className="relative isolate overflow-hidden rounded-[30px] bg-[#101522] text-white shadow-[0_24px_70px_rgba(16,19,29,0.18)] sm:rounded-[38px]">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_80%_12%,rgba(169,220,63,0.33),transparent_29%),radial-gradient(ellipse_at_70%_100%,rgba(56,91,154,0.3),transparent_48%),linear-gradient(115deg,#11131d_0%,#11192b_52%,#080a10_100%)]" />
        <div className="absolute -right-10 top-16 -z-10 h-72 w-72 rounded-full border border-white/[0.07] sm:right-[11%] sm:top-8 sm:h-[430px] sm:w-[430px]" />
        <div className="absolute -right-2 top-24 -z-10 h-56 w-56 rounded-full border border-white/[0.08] sm:right-[14%] sm:top-14 sm:h-[340px] sm:w-[340px]" />
        <div className="grid min-h-[430px] items-center gap-8 px-6 py-12 sm:px-10 sm:py-14 lg:min-h-[470px] lg:grid-cols-[1.05fr_0.95fr] lg:px-[7%]">
          <div className="max-w-[650px]">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/70 backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-campus-lime shadow-[0_0_12px_rgba(169,220,63,0.9)]" />Made for your campus
            </div>
            <h1 className="mt-6 text-[clamp(2.8rem,7vw,5.6rem)] font-bold leading-[0.96] tracking-[-0.065em]">
              Good things<br />deserve a <span className="text-campus-lime">second</span><br className="hidden sm:block" /> campus.
            </h1>
            <p className="mt-5 max-w-lg text-sm leading-6 text-white/65 sm:text-base sm:leading-7">Find pre-loved essentials, pass along what you no longer need, and keep great stuff moving around your college community.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/search" className="inline-flex min-h-12 items-center gap-3 rounded-full bg-campus-lime px-5 text-sm font-bold text-campus-ink transition hover:-translate-y-0.5 hover:bg-lime-300">
                Explore finds<Icon name="arrow" size={18} />
              </Link>
              <Link to="/sell" className="inline-flex min-h-12 items-center gap-2 rounded-full border border-white/20 bg-white/[0.06] px-5 text-sm font-semibold text-white transition hover:bg-white/10">
                <Icon name="plus" size={17} />List an item
              </Link>
            </div>
          </div>

          <div className="relative hidden h-[330px] lg:block" aria-hidden="true">
            <div className="absolute left-[9%] top-[15%] rotate-[-8deg] rounded-[28px] border border-white/15 bg-white/[0.07] p-5 shadow-2xl backdrop-blur-xl">
              <div className="flex h-28 w-36 items-center justify-center rounded-2xl bg-gradient-to-br from-lime-300 to-lime-600 text-6xl text-campus-ink">✦</div>
              <p className="mt-4 text-xs font-bold uppercase tracking-[0.17em] text-white/55">Pass it along</p>
            </div>
            <div className="absolute right-[6%] top-[7%] rotate-[7deg] rounded-[24px] border border-white/15 bg-white/[0.08] p-4 shadow-2xl backdrop-blur-xl">
              <div className="flex h-24 w-28 items-center justify-center rounded-[18px] bg-gradient-to-br from-sky-100 to-slate-400 text-5xl text-slate-800">⌘</div>
              <p className="mt-3 text-xs font-semibold text-white/75">Good finds, nearby</p>
            </div>
            <div className="absolute bottom-[4%] right-[23%] flex rotate-[-3deg] items-center gap-3 rounded-full border border-white/15 bg-[#202736]/80 px-4 py-3 shadow-2xl backdrop-blur-xl">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-campus-lime/20 text-campus-lime"><Icon name="sparkle" size={21} /></span>
              <span><span className="block text-sm font-bold">Buy · Sell · Donate</span><span className="mt-0.5 block text-[11px] text-white/50">All around your campus</span></span>
            </div>
          </div>
        </div>
        <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-1.5" aria-hidden="true">
          <span className="h-1.5 w-10 rounded-full bg-white" /><span className="h-1.5 w-5 rounded-full bg-white/25" /><span className="h-1.5 w-5 rounded-full bg-white/25" />
        </div>
      </section>

      <section className="pt-8 sm:pt-10" aria-labelledby="browse-heading">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-lime-700">A little bit of everything</p>
            <h2 id="browse-heading" className="mt-2 text-2xl font-bold tracking-[-0.04em] sm:text-3xl">Browse your way</h2>
          </div>
          <button type="button" onClick={() => navigate("/search")} className="hidden items-center gap-1 text-sm font-bold text-blue-800 hover:text-blue-950 sm:flex">See all<Icon name="arrow" size={16} /></button>
        </div>
        <div className="mt-5 flex gap-2.5 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {categories.map((category, index) => (
            <button
              type="button"
              key={category}
              onClick={() => navigate(`/search?category=${encodeURIComponent(category)}`)}
              className={[
                "shrink-0 rounded-full border px-4 py-2.5 text-sm font-semibold transition",
                index === 0 ? "border-campus-ink bg-campus-ink text-white" : "border-slate-200 bg-white text-slate-600 hover:border-lime-300 hover:text-campus-ink",
              ].join(" ")}
            >{category}</button>
          ))}
        </div>
      </section>

      <section className="mt-7 rounded-[28px] border border-slate-200/80 bg-white p-6 shadow-[0_12px_45px_rgba(20,30,48,0.04)] sm:mt-9 sm:p-9">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-lime-700">Straight from your community</p><h2 className="mt-2 text-2xl font-bold tracking-[-0.04em]">Fresh on campus</h2></div>
          <Link to="/search" className="inline-flex items-center gap-1 text-sm font-bold text-blue-800 hover:text-blue-950">See all<Icon name="arrow" size={16} /></Link>
        </div>

        {error && <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700" role="alert"><p>{error}</p><button type="button" className="mt-2 font-bold underline" onClick={() => loadPage(1)}>Try again</button></div>}
        {loading && <ProductSkeleton />}
        {!loading && !error && products.length === 0 && (
          <div className="flex flex-col items-center py-12 text-center sm:py-16">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-lime-100 text-lime-800"><Icon name="box" size={27} /></span>
            <h3 className="mt-5 text-xl font-bold tracking-tight">Your next great find is out there.</h3>
            <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">Browse by category or be the first to pass something along.</p>
            <Link to="/sell" className="mt-5 text-sm font-bold text-blue-800 hover:text-blue-950">List an item <span aria-hidden="true">→</span></Link>
          </div>
        )}
        {products.length > 0 && <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">{products.map((product) => <ProductCard key={product._id} product={product} />)}</div>}
        {loadingMore && <div className="mt-6"><ProductSkeleton compact /></div>}
        <div ref={loadMoreRef} aria-hidden="true" className="h-1" />
      </section>
    </div>
  );
}

function ProductSkeleton({ compact = false }) {
  return (
    <div className={`mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4 ${compact ? "max-h-72 overflow-hidden" : ""}`} aria-label="Loading listings">
      {Array.from({ length: compact ? 4 : 8 }, (_, index) => (
        <div key={index} className="overflow-hidden rounded-[24px] border border-slate-100 bg-white">
          <div className="aspect-[4/4.35] animate-pulse bg-slate-100" />
          <div className="space-y-3 p-4"><div className="h-4 w-4/5 animate-pulse rounded bg-slate-100" /><div className="h-4 w-1/2 animate-pulse rounded bg-slate-100" /><div className="h-8 animate-pulse rounded bg-slate-50" /></div>
        </div>
      ))}
    </div>
  );
}
