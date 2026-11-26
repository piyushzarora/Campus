import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Icon from "../components/common/Icon.jsx";
import ProductCard from "../components/product/ProductCard.jsx";
import { fetchCategories, searchProducts } from "../services/productService.js";

const conditionOptions = ["New", "Like New", "Good", "Fair"];

export default function Search() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCategory = searchParams.get("category") || "";
  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [debouncedQuery, setDebouncedQuery] = useState(searchParams.get("q") || "");
  const [categories, setCategories] = useState([]);
  const [categoryId, setCategoryId] = useState(searchParams.get("categoryId") || "");
  const [subcategoryId, setSubcategoryId] = useState("");
  const [listingType, setListingType] = useState(searchParams.get("listingType") || "");
  const [sellerType, setSellerType] = useState("");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [conditions, setConditions] = useState([]);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [retryKey, setRetryKey] = useState(0);
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const activeCategory = categories.find((category) => category._id === categoryId);
  const activeSubcategories = activeCategory?.subcategories || [];
  const filterCount = useMemo(() => [categoryId, subcategoryId, listingType, sellerType, verifiedOnly, conditions.length > 0, minPrice, maxPrice].filter(Boolean).length, [categoryId, subcategoryId, listingType, sellerType, verifiedOnly, conditions, minPrice, maxPrice]);

  useEffect(() => {
    let active = true;
    fetchCategories()
      .then((items) => {
        if (!active) return;
        setCategories(items);
        if (!categoryId && initialCategory) {
          if (["Free items", "Free"].includes(initialCategory)) setListingType("Donate");
          else if (!["All finds", "All"].includes(initialCategory)) {
            const found = items.find((item) => item.name.toLowerCase() === initialCategory.toLowerCase() || (initialCategory === "Hostel" && item.name === "Hostel Essentials"));
            if (found) setCategoryId(found._id);
          }
        }
      })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || "Categories couldn’t be loaded."); })
      .finally(() => { if (active) setLoadingCategories(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => window.clearTimeout(timeout);
  }, [query]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const params = { page, limit: 20, sort };
    if (debouncedQuery) params.q = debouncedQuery;
    if (categoryId) params.categoryId = categoryId;
    if (subcategoryId) params.subcategoryId = subcategoryId;
    if (listingType) params.listingType = listingType;
    if (sellerType) params.sellerType = sellerType;
    if (verifiedOnly) params.verifiedOnly = true;
    if (conditions.length) params.condition = conditions.join(",");
    if (minPrice !== "") params.minPrice = minPrice;
    if (maxPrice !== "") params.maxPrice = maxPrice;

    searchProducts(params)
      .then((result) => {
        if (!active) return;
        setProducts(result.products);
        setPagination(result.pagination);
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || "Search is unavailable right now. Please try again.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [debouncedQuery, categoryId, subcategoryId, listingType, sellerType, verifiedOnly, conditions, minPrice, maxPrice, sort, page, retryKey]);

  const toggleCondition = (condition) => {
    setConditions((current) => current.includes(condition) ? current.filter((item) => item !== condition) : [...current, condition]);
    setPage(1);
  };

  const resetFilters = () => {
    setCategoryId(""); setSubcategoryId(""); setListingType(""); setSellerType(""); setVerifiedOnly(false); setConditions([]); setMinPrice(""); setMaxPrice(""); setSort("newest"); setPage(1);
    setSearchParams(query.trim() ? { q: query.trim() } : {});
  };

  const applySearchToUrl = (event) => {
    event.preventDefault();
    setPage(1);
    const next = {};
    if (query.trim()) next.q = query.trim();
    if (categoryId) next.categoryId = categoryId;
    if (subcategoryId) next.subcategoryId = subcategoryId;
    if (listingType) next.listingType = listingType;
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="mx-auto max-w-[1320px]">
      <div className="mb-6">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-lime-700">The good stuff is out there</p>
        <h1 className="mt-2 text-3xl font-bold tracking-[-0.05em] sm:text-4xl">Search campus finds</h1>
        <p className="mt-2 text-sm text-slate-500">Discover useful things being passed around your college community.</p>
      </div>

      <section className="rounded-[28px] border border-slate-200 bg-white p-4 shadow-[0_10px_40px_rgba(20,30,48,0.05)] sm:p-6" aria-label="Search filters">
        <form onSubmit={applySearchToUrl} className="flex gap-2">
          <label className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 focus-within:border-lime-500 focus-within:bg-white focus-within:ring-4 focus-within:ring-lime-100">
            <Icon name="search" size={20} className="shrink-0 text-lime-700" />
            <input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} maxLength={100} className="h-12 min-w-0 flex-1 bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400" placeholder="Search titles and descriptions" aria-label="Search titles and descriptions" />
          </label>
          <button type="submit" className="rounded-2xl bg-campus-ink px-5 text-sm font-bold text-white transition hover:bg-slate-800">Search</button>
        </form>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <FilterSelect label="Category" value={categoryId} onChange={(value) => { setCategoryId(value); setSubcategoryId(""); setPage(1); }} disabled={loadingCategories}>
            <option value="">All categories</option>{categories.map((category) => <option key={category._id} value={category._id}>{category.name}</option>)}
          </FilterSelect>
          <FilterSelect label="Subcategory" value={subcategoryId} onChange={(value) => { setSubcategoryId(value); setPage(1); }} disabled={!activeCategory}>
            <option value="">All subcategories</option>{activeSubcategories.map((subcategory) => <option key={subcategory._id} value={subcategory._id}>{subcategory.name}</option>)}
          </FilterSelect>
          <FilterSelect label="Listing type" value={listingType} onChange={(value) => { setListingType(value); setPage(1); }}>
            <option value="">Sell or donate</option><option value="Sell">For sale</option><option value="Donate">Free items</option>
          </FilterSelect>
          <FilterSelect label="Seller type" value={sellerType} onChange={(value) => { setSellerType(value); setPage(1); }}>
            <option value="">Students & alumni</option><option value="Student">Students</option><option value="Alumni">Alumni</option>
          </FilterSelect>
          <label className="block text-xs font-bold text-slate-600">Minimum price
            <input type="number" min="0" value={minPrice} onChange={(event) => { setMinPrice(event.target.value); setPage(1); }} className="form-control mt-1.5" placeholder="₹0" />
          </label>
          <label className="block text-xs font-bold text-slate-600">Maximum price
            <input type="number" min="0" value={maxPrice} onChange={(event) => { setMaxPrice(event.target.value); setPage(1); }} className="form-control mt-1.5" placeholder="No limit" />
          </label>
          <FilterSelect label="Sort by" value={sort} onChange={(value) => { setSort(value); setPage(1); }}>
            <option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option><option value="most_viewed">Most viewed</option>
          </FilterSelect>
          <label className="flex items-center gap-2 self-end rounded-xl border border-slate-200 px-3.5 py-3 text-xs font-semibold text-slate-700">
            <input type="checkbox" checked={verifiedOnly} onChange={(event) => { setVerifiedOnly(event.target.checked); setPage(1); }} className="h-4 w-4 accent-lime-600" />Verified sellers only
          </label>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-bold text-slate-500">Condition</span>
          {conditionOptions.map((condition) => <button key={condition} type="button" aria-pressed={conditions.includes(condition)} onClick={() => toggleCondition(condition)} className={`rounded-full border px-3.5 py-2 text-xs font-semibold transition ${conditions.includes(condition) ? "border-campus-ink bg-campus-ink text-white" : "border-slate-200 bg-white text-slate-600 hover:border-lime-400"}`}>{condition}</button>)}
          {filterCount > 0 && <button type="button" onClick={resetFilters} className="ml-auto text-xs font-bold text-slate-500 underline decoration-slate-300 underline-offset-4 hover:text-campus-ink">Clear {filterCount} filter{filterCount === 1 ? "" : "s"}</button>}
        </div>
      </section>

      <section className="mt-8" aria-live="polite">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div><h2 className="text-xl font-bold tracking-tight">{debouncedQuery ? `Results for “${debouncedQuery}”` : "Marketplace results"}</h2>{!loading && !error && <p className="mt-1 text-xs text-slate-500">{pagination?.total ?? 0} {pagination?.total === 1 ? "find" : "finds"}</p>}</div>
        </div>
        {error && <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700" role="alert">{error}<button type="button" onClick={() => setRetryKey((key) => key + 1)} className="ml-2 font-bold underline">Try again</button></div>}
        {loading && <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 8 }, (_, index) => <div key={index} className="overflow-hidden rounded-3xl bg-white"><div className="aspect-[4/4.3] animate-pulse bg-slate-100" /><div className="space-y-3 p-4"><div className="h-4 animate-pulse rounded bg-slate-100" /><div className="h-4 w-2/3 animate-pulse rounded bg-slate-100" /></div></div>)}</div>}
        {!loading && !error && products.length > 0 && <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">{products.map((product) => <ProductCard key={product._id} product={product} />)}</div>}
        {!loading && !error && products.length === 0 && <div className="rounded-[28px] border border-slate-200 bg-white px-6 py-14 text-center"><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-lime-100 text-lime-800"><Icon name="search" size={26} /></span><h3 className="mt-5 text-xl font-bold">No items found</h3><p className="mt-2 text-sm text-slate-500">Try adjusting your search or filters.</p><button type="button" onClick={resetFilters} className="mt-5 rounded-full bg-campus-ink px-5 py-2.5 text-sm font-bold text-white">Clear filters</button></div>}
        {!loading && !error && pagination?.totalPages > 1 && <div className="mt-7 flex items-center justify-center gap-3"><button type="button" disabled={page <= 1} onClick={() => { setPage((current) => current - 1); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold disabled:opacity-40">Previous</button><span className="text-xs font-semibold text-slate-500">Page {page} of {pagination.totalPages}</span><button type="button" disabled={!pagination.hasNextPage} onClick={() => { setPage((current) => current + 1); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold disabled:opacity-40">Next</button></div>}
      </section>
    </div>
  );
}

function FilterSelect({ label, value, onChange, children, disabled = false }) {
  return <label className="block text-xs font-bold text-slate-600">{label}<select value={value} onChange={(event) => onChange(event.target.value)} className="form-control mt-1.5" disabled={disabled}>{children}</select></label>;
}
