"use client";

import { useEffect, useRef, useCallback } from "react";
import * as d3 from "d3";
import { sankey, sankeyLinkHorizontal, SankeyNode, SankeyLink } from "d3-sankey";
import type { SankeyData, SankeyNode as ApiSankeyNode } from "@/types/api";

interface SankeyDiagramProps {
  data: SankeyData;
  width?: number;
  height?: number;
  onNodeClick?: (node: ApiSankeyNode) => void;
}

interface NodeExtra {
  id: string;
  name: string;
  type: "ministry" | "company";
}

interface LinkExtra {
  value: number;
}

type SNode = SankeyNode<NodeExtra, LinkExtra>;
type SLink = SankeyLink<NodeExtra, LinkExtra>;

export default function SankeyDiagram({
  data,
  width = 1200,
  height = 800,
  onNodeClick,
}: SankeyDiagramProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  const formatAmount = useCallback((value: number): string => {
    if (value >= 100000000) {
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

    const margin = { top: 20, right: 200, bottom: 20, left: 200 };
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
    const sankeyNodes = data.nodes.map((node) => ({
      id: node.id,
      name: node.name,
      type: node.type,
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

    // Create sankey generator
    const sankeyGenerator = sankey<NodeExtra, LinkExtra>()
      .nodeId((d) => d.id)
      .nodeWidth(20)
      .nodePadding(12)
      .extent([
        [0, 0],
        [innerWidth, innerHeight],
      ]);

    const sankeyData = sankeyGenerator({
      nodes: sankeyNodes.map((d) => ({ ...d })),
      links: sankeyLinks.map((d) => ({ ...d })),
    });

    // Color scales
    const ministryColor = d3.scaleOrdinal<string>()
      .domain(data.nodes.filter((n) => n.type === "ministry").map((n) => n.id))
      .range(d3.schemeTableau10);

    const getNodeColor = (node: SNode): string => {
      if (node.type === "ministry") {
        return ministryColor(node.id);
      }
      // Company nodes: use gradient based on source ministry
      return "#94a3b8";
    };

    // Draw links
    const links = g
      .append("g")
      .attr("fill", "none")
      .selectAll("path")
      .data(sankeyData.links)
      .join("path")
      .attr("d", sankeyLinkHorizontal())
      .attr("stroke", (d: SLink) => {
        const sourceNode = d.source as SNode;
        return ministryColor(sourceNode.id);
      })
      .attr("stroke-opacity", 0.4)
      .attr("stroke-width", (d: SLink) => Math.max(1, d.width || 0))
      .style("cursor", "pointer");

    // Link hover effects
    links
      .on("mouseover", function (event: MouseEvent, d: SLink) {
        d3.select(this).attr("stroke-opacity", 0.7);

        const sourceNode = d.source as SNode;
        const targetNode = d.target as SNode;

        // Show tooltip
        const tooltip = d3.select("#sankey-tooltip");
        tooltip
          .style("opacity", 1)
          .style("left", `${event.pageX + 10}px`)
          .style("top", `${event.pageY - 10}px`)
          .html(
            `<div class="font-bold">${sourceNode.name} → ${targetNode.name}</div>
             <div class="text-lg">${formatAmount(d.value)}</div>`
          );
      })
      .on("mouseout", function () {
        d3.select(this).attr("stroke-opacity", 0.4);
        d3.select("#sankey-tooltip").style("opacity", 0);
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

        const tooltip = d3.select("#sankey-tooltip");
        tooltip
          .style("opacity", 1)
          .style("left", `${event.pageX + 10}px`)
          .style("top", `${event.pageY - 10}px`)
          .html(
            `<div class="font-bold">${d.name}</div>
             <div class="text-sm text-gray-500">${d.type === "ministry" ? "府省" : "企業"}</div>
             <div class="text-lg">${formatAmount(totalValue)}</div>`
          );
      })
      .on("mouseout", function () {
        d3.select(this).attr("opacity", 0.9);
        d3.select("#sankey-tooltip").style("opacity", 0);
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
      .attr("font-size", "12px")
      .attr("fill", "#374151")
      .text((d: SNode) => {
        // Truncate long names
        const maxLength = 20;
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
        id="sankey-tooltip"
        className="absolute pointer-events-none bg-white px-3 py-2 rounded-lg shadow-lg border border-gray-200 opacity-0 transition-opacity z-50"
      />
    </div>
  );
}
