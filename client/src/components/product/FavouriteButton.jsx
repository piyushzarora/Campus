import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import Icon from "../common/Icon.jsx";

export default function FavouriteButton({ productId, className = "", onChanged, unavailable = false }) {
  const { user, favouriteIds, toggleFavourite } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const isFavourited = favouriteIds.includes(String(productId));
  const cannotAdd = unavailable && !isFavourited;

  const toggle = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    setError("");
    if (!user) {
      navigate("/login", { state: { from: location } });
      return;
    }
    if (pending) return;
    setPending(true);
    try {
      const nextState = await toggleFavourite(String(productId));
      onChanged?.(nextState);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Couldn’t update your favourites. Try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={toggle}
        disabled={pending || cannotAdd}
        aria-label={cannotAdd ? "Listing unavailable" : isFavourited ? "Remove from favourites" : "Add to favourites"}
        aria-pressed={isFavourited}
        title={cannotAdd ? "This listing is unavailable" : isFavourited ? "Remove from favourites" : "Add to favourites"}
        className={`flex h-10 w-10 items-center justify-center rounded-full border border-white/80 bg-white/95 text-slate-600 shadow-md transition hover:scale-105 hover:text-rose-600 disabled:opacity-60 ${isFavourited ? "text-rose-600" : ""} ${className}`}
      >
        <Icon name="heart" size={20} strokeWidth={2} fill={isFavourited ? "currentColor" : "none"} />
      </button>
      {error && <span className="sr-only" role="status">{error}</span>}
    </>
  );
}
