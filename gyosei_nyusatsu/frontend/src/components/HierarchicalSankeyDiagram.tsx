"use client";

import { useEffect, useRef, useCallback } from "react";
import * as d3 from "d3";
import { sankey, sankeyLinkHorizontal, SankeyNode, SankeyLink } from "d3-sankey";
import type { HierarchicalSankeyData, HierarchicalSankeyNode as ApiSankeyNode } from "@/types/api";

interface HierarchicalSankeyDiagramProps {
  data: HierarchicalSankeyData;
  width?: number;
  height?: number;
  onNodeClick?: (node: ApiSankeyNode) => void;
}

interface NodeExtra {
  id: string;
  name: string;
  type: "ministry" | "company";
  level: number;
  parent_id: string | null;
}

interface LinkExtra {
  value: number;
}

type SNode = SankeyNode<NodeExtra, LinkExtra>;
type SLink = SankeyLink<NodeExtra, LinkExtra>;

export default function HierarchicalSankeyDiagram({
  data,
  width = 1200,
  height = 1600,
  onNodeClick,
}: HierarchicalSankeyDiagramProps) {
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
    if (!svgRef.current || !data.nodes.length) return;

    // Clear previous content
    d3.select(svgRef.current).selectAll("*").remove();

    const margin = { top: 20, right: 250, bottom: 20, left: 200 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    const svg = d3
      .select(svgRef.current)
      .attr("width", width)
      .attr("height", height);

    const g = svg
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    // Create node ID set for validation
    const nodeIdSet = new Set(data.nodes.map((n) => n.id));

    // Prepare data for d3-sankey
    const sankeyNodes: NodeExtra[] = data.nodes.map((node) => ({
      id: node.id,
      name: node.name,
      type: node.type,
      level: node.level,
      parent_id: node.parent_id,
    }));

    // Filter out links with invalid source/target
    const sankeyLinks = data.links
      .filter((link) => nodeIdSet.has(link.source) && nodeIdSet.has(link.target))
      .map((link) => ({
        source: link.source,
        target: link.target,
        value: link.value,
      }));

    // Skip if no valid links
    if (sankeyLinks.length === 0) {
      return;
    }

    // Calculate total value for each node (for sorting)
    const nodeValueMap = new Map<string, number>();
    sankeyLinks.forEach((link) => {
      // For source nodes (ministries), sum outgoing values
      nodeValueMap.set(link.source, (nodeValueMap.get(link.source) || 0) + link.value);
      // For target nodes (companies), sum incoming values
      nodeValueMap.set(link.target, (nodeValueMap.get(link.target) || 0) + link.value);
    });

    // Create sankey generator with sorting by value (descending)
    const sankeyGenerator = sankey<NodeExtra, LinkExtra>()
      .nodeId((d) => d.id)
      .nodeWidth(20)
      .nodePadding(12)
      .nodeSort((a, b) => {
        // Sort by total value descending (larger amounts at top)
        const aValue = nodeValueMap.get(a.id) || 0;
        const bValue = nodeValueMap.get(b.id) || 0;
        return bValue - aValue;
      })
      .extent([
        [0, 0],
        [innerWidth, innerHeight],
      ]);

    const sankeyData = sankeyGenerator({
      nodes: sankeyNodes.map((d) => ({ ...d })),
      links: sankeyLinks.map((d) => ({ ...d })),
    });

    // Color scales based on level
    const levelColors = [
      "#1e40af", // Level 0: トップ省庁 (濃い青)
      "#3b82f6", // Level 1: 子省庁 (青)
      "#60a5fa", // Level 2: 孫省庁 (薄い青)
      "#93c5fd", // Level 3: ひ孫省庁
    ];
    const companyColor = "#f59e0b"; // 企業 (オレンジ)

    const getNodeColor = (node: SNode): string => {
      if (node.type === "company") {
        return companyColor;
      }
      return levelColors[Math.min(node.level, levelColors.length - 1)];
    };

    const getLinkColor = (link: SLink): string => {
      const sourceNode = link.source as SNode;
      return getNodeColor(sourceNode);
    };

    // Draw links
    const links = g
      .append("g")
      .attr("fill", "none")
      .selectAll("path")
      .data(sankeyData.links)
      .join("path")
      .attr("d", sankeyLinkHorizontal())
      .attr("stroke", (d: SLink) => getLinkColor(d))
      .attr("stroke-opacity", 0.3)
      .attr("stroke-width", (d: SLink) => Math.max(1, d.width || 0))
      .style("cursor", "pointer");

    // Link hover effects
    links
      .on("mouseover", function (event: MouseEvent, d: SLink) {
        d3.select(this).attr("stroke-opacity", 0.6);

        const sourceNode = d.source as SNode;
        const targetNode = d.target as SNode;

        // Show tooltip (above cursor, centered)
        const tooltip = d3.select("#hierarchical-sankey-tooltip");
        tooltip
          .style("opacity", 1)
          .style("left", `${event.clientX}px`)
          .style("top", `${event.clientY - 10}px`)
          .html(
            `<div class="font-bold text-gray-900">${sourceNode.name} → ${targetNode.name}</div>
             <div class="text-lg text-gray-900">${formatAmount(d.value)}</div>`
          );
      })
      .on("mouseout", function () {
        d3.select(this).attr("stroke-opacity", 0.3);
        d3.select("#hierarchical-sankey-tooltip").style("opacity", 0);
      });

    // Draw nodes
    const nodes = g
      .append("g")
      .selectAll("rect")
      .data(sankeyData.nodes)
      .join("rect")
      .attr("x", (d: SNode) => d.x0 || 0)
      .attr("y", (d: SNode) => d.y0 || 0)
      .attr("width", (d: SNode) => (d.x1 || 0) - (d.x0 || 0))
      .attr("height", (d: SNode) => Math.max(1, (d.y1 || 0) - (d.y0 || 0)))
      .attr("fill", getNodeColor)
      .attr("opacity", 0.9)
      .style("cursor", "pointer");

    // Node click handler
    nodes.on("click", (event: MouseEvent, d: SNode) => {
      if (onNodeClick) {
        onNodeClick({
          id: d.id,
          name: d.name,
          type: d.type,
          level: d.level,
          parent_id: d.parent_id,
        });
      }
    });

    // Node hover effects
    nodes
      .on("mouseover", function (event: MouseEvent, d: SNode) {
        d3.select(this).attr("opacity", 1);

        // Calculate total value
        const totalValue = (d.sourceLinks || []).reduce(
          (sum: number, link: SLink) => sum + link.value,
          0
        ) || (d.targetLinks || []).reduce(
          (sum: number, link: SLink) => sum + link.value,
          0
        );

        const levelLabel = d.type === "company"
          ? "企業"
          : d.level === 0
            ? "トップ省庁"
            : d.level === 1
              ? "子機関"
              : "下部機関";

        // Show tooltip (above cursor, centered)
        const tooltip = d3.select("#hierarchical-sankey-tooltip");
        tooltip
          .style("opacity", 1)
          .style("left", `${event.clientX}px`)
          .style("top", `${event.clientY - 10}px`)
          .html(
            `<div class="font-bold text-gray-900">${d.name}</div>
             <div class="text-sm text-gray-600">${levelLabel}</div>
             <div class="text-lg text-gray-900">${formatAmount(totalValue)}</div>`
          );
      })
      .on("mouseout", function () {
        d3.select(this).attr("opacity", 0.9);
        d3.select("#hierarchical-sankey-tooltip").style("opacity", 0);
      });

    // Draw labels
    g.append("g")
      .selectAll("text")
      .data(sankeyData.nodes)
      .join("text")
      .attr("x", (d: SNode) => (d.x0 || 0) < innerWidth / 2 ? (d.x0 || 0) - 6 : (d.x1 || 0) + 6)
      .attr("y", (d: SNode) => ((d.y0 || 0) + (d.y1 || 0)) / 2)
      .attr("dy", "0.35em")
      .attr("text-anchor", (d: SNode) => (d.x0 || 0) < innerWidth / 2 ? "end" : "start")
      .attr("font-size", "11px")
      .attr("fill", "#374151")
      .text((d: SNode) => {
        // Truncate long names
        const maxLength = 25;
        return d.name.length > maxLength ? d.name.slice(0, maxLength) + "..." : d.name;
      });
  }, [data, width, height, onNodeClick, formatAmount]);

  if (!data.nodes.length) {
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
        id="hierarchical-sankey-tooltip"
        className="fixed pointer-events-none bg-white px-3 py-2 rounded-lg shadow-lg border border-gray-200 opacity-0 transition-opacity z-50 text-gray-900"
        style={{ transform: "translate(-50%, -100%)" }}
      />
      {/* Legend */}
      <div className="absolute top-4 right-4 bg-white rounded-lg p-3 text-sm border border-gray-200 shadow-md">
        <div className="font-semibold mb-2 text-gray-900">凡例</div>
        <div className="flex items-center gap-2 mb-1">
          <div className="w-4 h-4 rounded" style={{ backgroundColor: "#1e40af" }} />
          <span className="text-gray-800">トップ省庁</span>
        </div>
        <div className="flex items-center gap-2 mb-1">
          <div className="w-4 h-4 rounded" style={{ backgroundColor: "#3b82f6" }} />
          <span className="text-gray-800">子機関</span>
        </div>
        <div className="flex items-center gap-2 mb-1">
          <div className="w-4 h-4 rounded" style={{ backgroundColor: "#60a5fa" }} />
          <span className="text-gray-800">下部機関</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded" style={{ backgroundColor: "#f59e0b" }} />
          <span className="text-gray-800">企業</span>
        </div>
      </div>
    </div>
  );
}
