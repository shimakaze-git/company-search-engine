"use client";

import type { BidTypeStats } from "@/types/api";

interface BidTypeChartProps {
  data: BidTypeStats[];
  formatAmount: (value: number) => string;
  onBidTypeClick?: (bidTypeId: string, bidTypeName: string) => void;
  selectedBidTypeId?: string;
}

// 入札方式の色分け（公平性に基づく）
function getBidTypeColor(bidTypeName: string): string {
  if (bidTypeName.includes("一般競争")) {
    return "bg-green-500"; // 最も公平
  } else if (bidTypeName.includes("指名競争")) {
    return "bg-yellow-500"; // やや制限的
  } else if (bidTypeName.includes("公募")) {
    return "bg-blue-500"; // 比較的公平
  } else if (bidTypeName.includes("随意契約") && bidTypeName.includes("特定業者")) {
    return "bg-red-500"; // 要注意
  } else {
    return "bg-gray-500"; // その他
  }
}

function getBidTypeBgColor(bidTypeName: string): string {
  if (bidTypeName.includes("一般競争")) {
    return "bg-green-100";
  } else if (bidTypeName.includes("指名競争")) {
    return "bg-yellow-100";
  } else if (bidTypeName.includes("公募")) {
    return "bg-blue-100";
  } else if (bidTypeName.includes("随意契約") && bidTypeName.includes("特定業者")) {
    return "bg-red-100";
  } else {
    return "bg-gray-100";
  }
}

export default function BidTypeChart({
  data,
  formatAmount,
  onBidTypeClick,
  selectedBidTypeId,
}: BidTypeChartProps) {
  return (
    <div className="space-y-3">
      {data.map((item) => {
        const isSelected = selectedBidTypeId === item.bid_type_id;
        const barColor = getBidTypeColor(item.bid_type_name);
        const bgColor = getBidTypeBgColor(item.bid_type_name);

        return (
          <div
            key={item.bid_type_id}
            className={`p-3 rounded-lg cursor-pointer transition-all ${
              isSelected
                ? `${bgColor} ring-2 ring-blue-500`
                : "hover:bg-gray-50"
            }`}
            onClick={() => onBidTypeClick?.(item.bid_type_id, item.bid_type_name)}
          >
            <div className="flex justify-between items-center mb-1">
              <span className="text-sm font-medium text-gray-900">
                {item.bid_type_name}
              </span>
              <span className="text-sm text-gray-600">
                {item.contract_count}件 / {formatAmount(item.total_amount)}
              </span>
            </div>
            <div className="relative h-6 bg-gray-200 rounded overflow-hidden">
              <div
                className={`absolute top-0 left-0 h-full ${barColor} transition-all`}
                style={{ width: `${item.percentage}%` }}
              />
              <div className="absolute inset-0 flex items-center justify-end pr-2">
                <span className="text-xs font-medium text-gray-700">
                  {item.percentage.toFixed(1)}%
                </span>
              </div>
            </div>
          </div>
        );
      })}

      {/* 凡例 */}
      <div className="mt-4 pt-4 border-t border-gray-200">
        <div className="text-xs text-gray-500 mb-2">凡例（公平性の目安）</div>
        <div className="flex flex-wrap gap-3 text-xs">
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-green-500 rounded" />
            <span className="text-gray-700">一般競争入札</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-blue-500 rounded" />
            <span className="text-gray-700">公募型</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-yellow-500 rounded" />
            <span className="text-gray-700">指名競争入札</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-red-500 rounded" />
            <span className="text-gray-700">随意契約（特定業者）</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-gray-500 rounded" />
            <span className="text-gray-700">その他</span>
          </div>
        </div>
      </div>
    </div>
  );
}
