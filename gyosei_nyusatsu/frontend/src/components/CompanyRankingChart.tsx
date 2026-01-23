"use client";

import { useEffect, useRef, useCallback } from "react";
import * as d3 from "d3";
import type { CompanyRankingItem } from "@/types/api";

interface CompanyRankingChartProps {
  data: CompanyRankingItem[];
  width?: number;
  height?: number;
  onCompanyClick?: (companyId: string) => void;
}

export default function CompanyRankingChart({
  data,
  width = 800,
  height = 600,
  onCompanyClick,
}: CompanyRankingChartProps) {
  const svgRef = useRef<SVGSVGElement>(null);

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

  useEffect(() => {
    if (!svgRef.current || !data.length) return;

    // Clear previous content
    d3.select(svgRef.current).selectAll("*").remove();

    const margin = { top: 20, right: 120, bottom: 40, left: 200 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    const svg = d3
      .select(svgRef.current)
      .attr("width", width)
      .attr("height", height);

    const g = svg
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    // Scales
    const xScale = d3
      .scaleLinear()
      .domain([0, d3.max(data, (d) => d.total_amount) || 0])
      .range([0, innerWidth]);

    const yScale = d3
      .scaleBand()
      .domain(data.map((d) => d.company_id))
      .range([0, innerHeight])
      .padding(0.2);

    // Color scale based on amount
    const colorScale = d3
      .scaleSequential(d3.interpolateBlues)
      .domain([0, d3.max(data, (d) => d.total_amount) || 0]);

    // Draw bars
    const bars = g
      .selectAll("rect")
      .data(data)
      .join("rect")
      .attr("x", 0)
      .attr("y", (d) => yScale(d.company_id) || 0)
      .attr("width", (d) => xScale(d.total_amount))
      .attr("height", yScale.bandwidth())
      .attr("fill", (d) => colorScale(d.total_amount))
      .attr("opacity", 0.85)
      .style("cursor", "pointer");

    // Bar hover effects
    bars
      .on("mouseover", function (event: MouseEvent, d: CompanyRankingItem) {
        d3.select(this).attr("opacity", 1);

        const tooltip = d3.select("#ranking-tooltip");
        tooltip
          .style("opacity", 1)
          .style("left", `${event.pageX + 10}px`)
          .style("top", `${event.pageY - 10}px`)
          .html(
            `<div class="font-bold text-gray-900">${d.rank}位: ${d.company_name}</div>
             <div class="text-sm text-gray-600">法人番号: ${d.corporate_number}</div>
             <div class="text-lg text-gray-900">${formatAmount(d.total_amount)}</div>
             <div class="text-sm text-gray-600">${d.contract_count}件の契約</div>`
          );
      })
      .on("mouseout", function () {
        d3.select(this).attr("opacity", 0.85);
        d3.select("#ranking-tooltip").style("opacity", 0);
      })
      .on("click", (event: MouseEvent, d: CompanyRankingItem) => {
        if (onCompanyClick) {
          onCompanyClick(d.company_id);
        }
      });

    // Y axis (company names)
    g.append("g")
      .call(
        d3.axisLeft(yScale).tickFormat((companyId) => {
          const company = data.find((d) => d.company_id === companyId);
          if (!company) return "";
          const name = company.company_name;
          const maxLength = 20;
          return name.length > maxLength ? name.slice(0, maxLength) + "..." : name;
        })
      )
      .selectAll("text")
      .attr("fill", "#374151")
      .attr("font-size", "11px")
      .style("cursor", "pointer")
      .on("click", (event: MouseEvent, companyId: unknown) => {
        if (onCompanyClick && typeof companyId === "string") {
          onCompanyClick(companyId);
        }
      });

    // Remove axis line
    g.selectAll(".domain").attr("stroke", "#e5e7eb");
    g.selectAll(".tick line").attr("stroke", "#e5e7eb");

    // Amount labels on bars
    g.selectAll(".amount-label")
      .data(data)
      .join("text")
      .attr("class", "amount-label")
      .attr("x", (d) => xScale(d.total_amount) + 5)
      .attr("y", (d) => (yScale(d.company_id) || 0) + yScale.bandwidth() / 2)
      .attr("dy", "0.35em")
      .attr("fill", "#374151")
      .attr("font-size", "11px")
      .text((d) => formatAmount(d.total_amount));

    // Rank labels
    g.selectAll(".rank-label")
      .data(data)
      .join("text")
      .attr("class", "rank-label")
      .attr("x", -8)
      .attr("y", (d) => (yScale(d.company_id) || 0) + yScale.bandwidth() / 2)
      .attr("dy", "0.35em")
      .attr("text-anchor", "end")
      .attr("fill", "#6b7280")
      .attr("font-size", "10px")
      .text((d) => `${d.rank}`);

  }, [data, width, height, onCompanyClick, formatAmount]);

  if (!data.length) {
    return (
      <div className="flex items-center justify-center h-96 text-gray-500">
        データがありません
      </div>
    );
  }

  return (
    <div className="relative">
      <svg ref={svgRef} className="w-full" />
      <div
        id="ranking-tooltip"
        className="absolute pointer-events-none bg-white px-3 py-2 rounded-lg shadow-lg border border-gray-200 opacity-0 transition-opacity z-50"
      />
    </div>
  );
}
