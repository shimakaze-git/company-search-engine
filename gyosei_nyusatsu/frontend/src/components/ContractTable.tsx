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
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            <th
              scope="col"
              className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
            >
              契約日
            </th>
            <th
              scope="col"
              className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
            >
              発注機関
            </th>
            {showCompany && (
              <th
                scope="col"
                className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
              >
                受注企業
              </th>
            )}
            <th
              scope="col"
              className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[300px]"
            >
              件名
            </th>
            <th
              scope="col"
              className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
            >
              入札方式
            </th>
            <th
              scope="col"
              className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider"
            >
              契約金額
            </th>
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-200">
          {contracts.map((contract) => (
            <tr key={contract.id} className="hover:bg-gray-50">
              <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                {contract.contract_date}
              </td>
              <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                {contract.ministry.name}
              </td>
              {showCompany && (
                <td className="px-4 py-3 whitespace-nowrap text-sm">
                  {onCompanyClick ? (
                    <button
                      onClick={() => onCompanyClick(contract.company.id)}
                      className="text-blue-600 hover:text-blue-800 hover:underline"
                    >
                      {contract.company.name}
                    </button>
                  ) : (
                    <span className="text-gray-900">{contract.company.name}</span>
                  )}
                </td>
              )}
              <td className="px-4 py-3 text-sm text-gray-900">
                <div className="line-clamp-2" title={contract.title}>
                  {contract.title}
                </div>
              </td>
              <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                {contract.bid_type.name}
              </td>
              <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 text-right font-medium">
                {formatAmount(contract.amount)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
