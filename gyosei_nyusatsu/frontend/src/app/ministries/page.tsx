"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Header from "@/components/Header";
import { getMinistryList, getYears } from "@/lib/api";
import type { MinistryListResponse } from "@/types/api";

// 現在の年度を取得（4月始まり）
function getCurrentFiscalYear(): number {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  return month >= 4 ? year : year - 1;
}

type SortBy = "amount" | "count";

export default function MinistryListPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // URLパラメータから初期値を取得
  const initialQuery = searchParams.get("q") || "";
  const initialYear = searchParams.get("year");
  const initialSortBy = (searchParams.get("sort") as SortBy) || "amount";
  const initialPage = parseInt(searchParams.get("page") || "1", 10);

  // State
  const [years, setYears] = useState<number[]>([]);
  const [selectedYear, setSelectedYear] = useState<number | null>(
    initialYear ? parseInt(initialYear, 10) : null
  );
  const [sortBy, setSortBy] = useState<SortBy>(initialSortBy);
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [inputValue, setInputValue] = useState(initialQuery);
  const [page, setPage] = useState(initialPage);
  const [data, setData] = useState<MinistryListResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const formatAmount = useCallback((value: number): string => {
    if (value >= 1000000000000) {
      return `${(value / 1000000000000).toFixed(2)}兆円`;
    } else if (value >= 100000000) {
      return `${(value / 100000000).toFixed(1)}億円`;
    } else if (value >= 10000) {
      return `${(value / 10000).toFixed(0)}万円`;
    }
    return `${value.toLocaleString()}円`;
  }, []);

  // 年度一覧を取得
  useEffect(() => {
    const loadYears = async () => {
      try {
        const data = await getYears();
        setYears(data);
      } catch {
        setYears([getCurrentFiscalYear()]);
      }
    };
    loadYears();
  }, []);

  // URLパラメータを更新
  const updateUrl = useCallback(
    (newParams: { q?: string; year?: number | null; sort?: SortBy; page?: number }) => {
      const params = new URLSearchParams();
      const q = newParams.q !== undefined ? newParams.q : searchQuery;
      const y = newParams.year !== undefined ? newParams.year : selectedYear;
      const s = newParams.sort !== undefined ? newParams.sort : sortBy;
      const p = newParams.page !== undefined ? newParams.page : page;

      if (q) params.set("q", q);
      if (y) params.set("year", String(y));
      if (s !== "amount") params.set("sort", s);
      if (p > 1) params.set("page", String(p));

      const queryString = params.toString();
      router.push(queryString ? `/ministries?${queryString}` : "/ministries", { scroll: false });
    },
    [router, searchQuery, selectedYear, sortBy, page]
  );

  // 省庁一覧を取得
  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        const result = await getMinistryList({
          year: selectedYear || undefined,
          q: searchQuery || undefined,
          sort_by: sortBy,
          page,
          page_size: 50,
        });
        setData(result);
      } catch (err) {
        console.error("Failed to load ministry list:", err);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [selectedYear, searchQuery, sortBy, page]);

  // フィルター変更時にページをリセット
  useEffect(() => {
    setPage(1);
  }, [selectedYear, searchQuery, sortBy]);

  // 検索実行
  const handleSearch = useCallback(() => {
    setSearchQuery(inputValue);
    updateUrl({ q: inputValue, page: 1 });
  }, [inputValue, updateUrl]);

  // Enterキーで検索
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") {
        handleSearch();
      }
    },
    [handleSearch]
  );

  // 検索クリア
  const handleClearSearch = useCallback(() => {
    setInputValue("");
    setSearchQuery("");
    updateUrl({ q: "", page: 1 });
  }, [updateUrl]);

  const handleMinistryClick = (ministryId: string) => {
    router.push(`/ministries/${ministryId}`);
  };

  const handleYearChange = (year: number | null) => {
    setSelectedYear(year);
    setPage(1);
    updateUrl({ year, page: 1 });
  };

  const handleSortChange = (sort: SortBy) => {
    setSortBy(sort);
    setPage(1);
    updateUrl({ sort, page: 1 });
  };

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
    updateUrl({ page: newPage });
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />

      {/* サブヘッダー */}
      <div className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-4 py-3 sm:px-6 lg:px-8">
          <h2 className="text-lg font-semibold text-gray-900">省庁一覧</h2>
          <p className="text-sm text-gray-500">
            発注額・件数で省庁をランキング表示
          </p>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
        {/* フィルター */}
        <div className="bg-white rounded-lg shadow p-4 mb-6">
          <div className="flex flex-wrap gap-4 items-end">
            {/* 省庁名検索 */}
            <div className="flex-1 min-w-[200px]">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                省庁名検索
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="省庁名を入力..."
                  className="flex-1 rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-gray-900 bg-white"
                />
                <button
                  onClick={handleSearch}
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm"
                >
                  検索
                </button>
                {searchQuery && (
                  <button
                    onClick={handleClearSearch}
                    className="px-3 py-2 text-gray-600 hover:text-gray-800 text-sm"
                  >
                    クリア
                  </button>
                )}
              </div>
            </div>

            {/* 年度選択 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                年度
              </label>
              <select
                value={selectedYear ?? ""}
                onChange={(e) =>
                  handleYearChange(e.target.value ? Number(e.target.value) : null)
                }
                className="block w-40 rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-gray-900 bg-white"
              >
                <option value="" className="text-gray-900">
                  全年度累計
                </option>
                {years.map((year) => (
                  <option key={year} value={year} className="text-gray-900">
                    {year}年度
                  </option>
                ))}
              </select>
            </div>

            {/* ソート選択 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                並び順
              </label>
              <select
                value={sortBy}
                onChange={(e) => handleSortChange(e.target.value as SortBy)}
                className="block w-40 rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-gray-900 bg-white"
              >
                <option value="amount" className="text-gray-900">
                  発注額順
                </option>
                <option value="count" className="text-gray-900">
                  発注件数順
                </option>
              </select>
            </div>
          </div>

          {/* 検索条件表示 & 件数表示 */}
          <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-200">
            <div className="text-sm text-gray-600">
              {searchQuery && (
                <span className="mr-2">
                  「<span className="font-medium">{searchQuery}</span>」で検索中
                </span>
              )}
            </div>
            {data && (
              <div className="text-sm text-gray-600">
                {data.count.toLocaleString()}機関
              </div>
            )}
          </div>
        </div>

        {/* 省庁一覧 */}
        <div className="bg-white rounded-lg shadow">
          {loading && (
            <div className="flex items-center justify-center h-96">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500" />
            </div>
          )}

          {!loading && data && data.results.length > 0 && (
            <>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th
                        scope="col"
                        className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-16"
                      >
                        順位
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                      >
                        省庁名
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                      >
                        所属省庁
                      </th>
                      <th
                        scope="col"
                        className={`px-4 py-3 text-right text-xs font-medium uppercase tracking-wider ${
                          sortBy === "amount" ? "text-blue-600" : "text-gray-500"
                        }`}
                      >
                        発注額
                      </th>
                      <th
                        scope="col"
                        className={`px-4 py-3 text-right text-xs font-medium uppercase tracking-wider ${
                          sortBy === "count" ? "text-blue-600" : "text-gray-500"
                        }`}
                      >
                        件数
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {data.results.map((item) => (
                      <tr
                        key={item.ministry_id}
                        className="hover:bg-gray-50 cursor-pointer"
                        onClick={() => handleMinistryClick(item.ministry_id)}
                      >
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500 font-medium">
                          {item.rank}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-blue-600 hover:underline font-medium">
                          {item.ministry_name}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                          {item.parent_ministry_name || "-"}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 text-right font-medium">
                          {formatAmount(item.total_amount)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 text-right">
                          {item.contract_count.toLocaleString()}件
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* ページネーション */}
              {data.total_pages > 1 && (
                <div className="flex items-center justify-center gap-2 py-4 border-t border-gray-200">
                  <button
                    onClick={() => handlePageChange(Math.max(1, page - 1))}
                    disabled={page === 1}
                    className="px-3 py-1 rounded border border-gray-300 text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 text-gray-900"
                  >
                    前へ
                  </button>
                  <span className="px-3 py-1 text-sm text-gray-700">
                    {page} / {data.total_pages}
                  </span>
                  <button
                    onClick={() => handlePageChange(Math.min(data.total_pages, page + 1))}
                    disabled={page === data.total_pages}
                    className="px-3 py-1 rounded border border-gray-300 text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 text-gray-900"
                  >
                    次へ
                  </button>
                </div>
              )}
            </>
          )}

          {!loading && (!data || data.results.length === 0) && (
            <div className="flex items-center justify-center h-96 text-gray-500">
              データがありません
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t mt-8">
        <div className="max-w-7xl mx-auto px-4 py-4 sm:px-6 lg:px-8">
          <p className="text-sm text-gray-500 text-center">
            データソース: 調達ポータル（政府調達情報）
          </p>
        </div>
      </footer>
    </div>
  );
}
