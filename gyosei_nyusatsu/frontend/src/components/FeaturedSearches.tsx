"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface FeaturedSearch {
  label: string;
  query: string;
  type: "company" | "ministry" | "highlight";
}

// TODO: 将来的にAPIから取得
// GET /api/featured-searches/ で取得できるようにする
const FEATURED_SEARCHES: FeaturedSearch[] = [
  { label: "NTTデータ", query: "NTTデータ", type: "company" },
  { label: "電通", query: "電通", type: "company" },
  { label: "富士通", query: "富士通", type: "company" },
  { label: "日立製作所", query: "日立製作所", type: "company" },
];

export default function FeaturedSearches() {
  const router = useRouter();
  const [searches, setSearches] = useState<FeaturedSearch[]>([]);

  useEffect(() => {
    // TODO: APIから取得する場合はここで fetch
    // const res = await fetch('/api/featured-searches/');
    // const data = await res.json();
    // setSearches(data);
    setSearches(FEATURED_SEARCHES);
  }, []);

  if (searches.length === 0) {
    return null;
  }

  const handleClick = (search: FeaturedSearch) => {
    if (search.type === "company") {
      router.push(`/companies?q=${encodeURIComponent(search.query)}`);
    } else if (search.type === "ministry") {
      router.push(`/ministries?q=${encodeURIComponent(search.query)}`);
    }
  };

  return (
    <div className="w-full bg-white border-b border-slate-200 py-2 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto flex items-center gap-3 text-xs overflow-x-auto">
        <span className="font-bold text-slate-400 uppercase tracking-wider flex-shrink-0">
          注目:
        </span>
        {searches.map((search, index) => (
          <button
            key={index}
            onClick={() => handleClick(search)}
            className={`px-3 py-1 rounded-full transition-colors whitespace-nowrap ${
              search.type === "highlight"
                ? "bg-rose-50 border border-rose-100 text-rose-600 hover:bg-rose-100 font-bold flex items-center gap-1"
                : "bg-slate-100 hover:bg-slate-200 text-slate-700"
            }`}
          >
            {search.type === "highlight" && (
              <span className="w-1.5 h-1.5 bg-rose-500 rounded-full" />
            )}
            {search.label}
          </button>
        ))}
      </div>
    </div>
  );
}
