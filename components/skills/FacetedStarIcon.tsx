"use client";

import * as React from "react";

interface FacetedStarIconProps {
  isStarred?: boolean;
  active?: boolean;
  size?: number;
  className?: string;
  interactive?: boolean;
  onClick?: (e: React.MouseEvent) => void;
  title?: string;
}

/**
 * Faceted 3D Origami Star Icon (Sample A)
 * Precision 5-point star with 10 faceted triangles (5 light, 5 shadow)
 * creating a rich 3D medal relief effect.
 */
export function FacetedStarIcon({
  isStarred = false,
  active,
  size = 18,
  className = "",
  interactive = true,
  onClick,
  title,
}: FacetedStarIconProps) {
  const effectiveStarred = active !== undefined ? active : isStarred;
  // Center C = (12, 12)
  // Outer points:
  // P0 = (12, 2.5)       - Top
  // P1 = (21.04, 9.06)   - Right top
  // P2 = (17.58, 19.69)  - Right bottom
  // P3 = (6.42, 19.69)   - Left bottom
  // P4 = (2.96, 9.06)    - Left top
  // Inner points:
  // I0 = (14.47, 8.60)   - Upper right inner
  // I1 = (16.00, 13.30)  - Lower right inner
  // I2 = (12.00, 16.20)  - Bottom inner
  // I3 = (8.00, 13.30)   - Lower left inner
  // I4 = (9.53, 8.60)    - Upper left inner

  const handleClick = (e: React.MouseEvent) => {
    if (interactive && onClick) {
      e.stopPropagation();
      onClick(e);
    }
  };

  const defaultTitle = effectiveStarred
    ? "Core Competency (Starred Key Learning Outcome)"
    : "Mark as Core Competency";

  return (
    <span
      role={interactive && onClick ? "button" : undefined}
      tabIndex={interactive && onClick ? 0 : undefined}
      onClick={handleClick}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && interactive && onClick) {
          e.preventDefault();
          onClick(e as unknown as React.MouseEvent);
        }
      }}
      title={title || defaultTitle}
      className={`inline-flex items-center justify-center select-none transition-all duration-150 ${
        interactive && onClick ? "cursor-pointer hover:scale-115 active:scale-95 group" : ""
      } ${className}`}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="overflow-visible drop-shadow-xs"
      >
        {effectiveStarred ? (
          <g>
            {/* --- LIGHT FACETS (Left side of each star tip) --- */}
            {/* Top point left facet: P0 -> C -> I4 */}
            <polygon
              points="12,2.5 12,12 9.53,8.60"
              fill="#FDE047"
              stroke="#F59E0B"
              strokeWidth="0.4"
            />
            {/* Right-top point left facet: P1 -> C -> I0 */}
            <polygon
              points="21.04,9.06 12,12 14.47,8.60"
              fill="#FDE047"
              stroke="#F59E0B"
              strokeWidth="0.4"
            />
            {/* Right-bottom point left facet: P2 -> C -> I1 */}
            <polygon
              points="17.58,19.69 12,12 16.00,13.30"
              fill="#FDE047"
              stroke="#F59E0B"
              strokeWidth="0.4"
            />
            {/* Left-bottom point left facet: P3 -> C -> I2 */}
            <polygon
              points="6.42,19.69 12,12 12.00,16.20"
              fill="#FDE047"
              stroke="#F59E0B"
              strokeWidth="0.4"
            />
            {/* Left-top point left facet: P4 -> C -> I3 */}
            <polygon
              points="2.96,9.06 12,12 8.00,13.30"
              fill="#FDE047"
              stroke="#F59E0B"
              strokeWidth="0.4"
            />

            {/* --- SHADOW FACETS (Right side of each star tip) --- */}
            {/* Top point right facet: P0 -> I0 -> C */}
            <polygon
              points="12,2.5 14.47,8.60 12,12"
              fill="#D97706"
              stroke="#B45309"
              strokeWidth="0.4"
            />
            {/* Right-top point right facet: P1 -> I1 -> C */}
            <polygon
              points="21.04,9.06 16.00,13.30 12,12"
              fill="#D97706"
              stroke="#B45309"
              strokeWidth="0.4"
            />
            {/* Right-bottom point right facet: P2 -> I2 -> C */}
            <polygon
              points="17.58,19.69 12.00,16.20 12,12"
              fill="#D97706"
              stroke="#B45309"
              strokeWidth="0.4"
            />
            {/* Left-bottom point right facet: P3 -> I3 -> C */}
            <polygon
              points="6.42,19.69 8.00,13.30 12,12"
              fill="#D97706"
              stroke="#B45309"
              strokeWidth="0.4"
            />
            {/* Left-top point right facet: P4 -> I4 -> C */}
            <polygon
              points="2.96,9.06 9.53,8.60 12,12"
              fill="#D97706"
              stroke="#B45309"
              strokeWidth="0.4"
            />

            {/* Center ridge lines for faceted relief definition */}
            <line x1="12" y1="2.5" x2="12" y2="12" stroke="#FEF08A" strokeWidth="0.7" />
            <line x1="21.04" y1="9.06" x2="12" y2="12" stroke="#FEF08A" strokeWidth="0.7" />
            <line x1="17.58" y1="19.69" x2="12" y2="12" stroke="#FEF08A" strokeWidth="0.7" />
            <line x1="6.42" y1="19.69" x2="12" y2="12" stroke="#FEF08A" strokeWidth="0.7" />
            <line x1="2.96" y1="9.06" x2="12" y2="12" stroke="#FEF08A" strokeWidth="0.7" />
          </g>
        ) : (
          <g className="transition-colors text-slate-300 group-hover:text-amber-400">
            {/* Subtle faceted wireframe for unstarred state */}
            {/* Outer Star Contour */}
            <polygon
              points="12,2.5 14.47,8.60 21.04,9.06 16.00,13.30 17.58,19.69 12.00,16.20 6.42,19.69 8.00,13.30 2.96,9.06 9.53,8.60"
              fill="currentColor"
              fillOpacity="0.08"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {/* Faint internal facet ridge lines */}
            <line x1="12" y1="2.5" x2="12" y2="12" stroke="currentColor" strokeWidth="0.6" strokeOpacity="0.4" />
            <line x1="21.04" y1="9.06" x2="12" y2="12" stroke="currentColor" strokeWidth="0.6" strokeOpacity="0.4" />
            <line x1="17.58" y1="19.69" x2="12" y2="12" stroke="currentColor" strokeWidth="0.6" strokeOpacity="0.4" />
            <line x1="6.42" y1="19.69" x2="12" y2="12" stroke="currentColor" strokeWidth="0.6" strokeOpacity="0.4" />
            <line x1="2.96" y1="9.06" x2="12" y2="12" stroke="currentColor" strokeWidth="0.6" strokeOpacity="0.4" />
          </g>
        )}
      </svg>
    </span>
  );
}
