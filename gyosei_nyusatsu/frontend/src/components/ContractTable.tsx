"use client";

import type { Contract } from "@/types/api";

interface ContractTableProps {
  contracts: Contract[];
  formatAmount: (value: number) => string;
  showCompany?: boolean;
  onCompanyClick?: (companyId: string) => void;
}

export default function ContractTable({
  contracts,
  formatAmount,
  showCompany = false,
  onCompanyClick,
}: ContractTableProps) {
  return (
    <div className="table-container">
      <table className="table">
        <thead>
          <tr>
            <th>契約日</th>
            <th>発注機関</th>
            {showCompany && <th>受注企業</th>}
            <th className="min-w-[300px]">件名</th>
            <th>入札方式</th>
            <th className="text-center">取引種別</th>
            <th className="text-right">契約金額</th>
          </tr>
        </thead>
        <tbody>
          {contracts.map((contract) => (
            <tr key={contract.id}>
              <td className="whitespace-nowrap font-medium text-slate-900">
                {contract.contract_date}
              </td>
              <td className="whitespace-nowrap">
                {contract.ministry.name}
              </td>
              {showCompany && (
                <td className="whitespace-nowrap">
                  {onCompanyClick ? (
                    <button
                      onClick={() => onCompanyClick(contract.company.id)}
                      className="text-primary-600 hover:text-primary-700 hover:underline font-medium"
                    >
                      {contract.company.name}
                    </button>
                  ) : (
                    <span>{contract.company.name}</span>
                  )}
                </td>
              )}
              <td>
                <div className="line-clamp-2" title={contract.title}>
                  {contract.title}
                </div>
              </td>
              <td className="whitespace-nowrap text-slate-500">
                {contract.bid_type.name}
              </td>
              <td className="whitespace-nowrap text-center">
                {contract.is_revenue ? (
                  <span className="badge bg-purple-50 text-purple-700">
                    支払
                  </span>
                ) : (
                  <span className="badge badge-success">
                    受注
                  </span>
                )}
              </td>
              <td className={`whitespace-nowrap text-right font-semibold tabular-nums ${
                contract.is_revenue ? "text-purple-600" : "text-success-600"
              }`}>
                {formatAmount(contract.amount)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
