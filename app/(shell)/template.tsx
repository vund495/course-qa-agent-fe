"use client";

import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";

/**
 * Route-level crossfade.
 *
 * Starts at 0.6, never 0: the App Router swaps the subtree instantly, so an
 * opacity-0 start would paint a blank frame before the new page appears and
 * read as a flicker. Opacity only — a translate here would change the scroll
 * container's overflow and make the scrollbar blink.
 *
 * key={pathname} is what makes it fire: a route group is not a URL segment, so
 * this template never remounts on its own and `initial` would only run once.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  if (reduce) return <>{children}</>;
  return (
    <motion.div
      key={pathname}
      className="flex min-h-0 w-full flex-1 flex-col"
      initial={{ opacity: 0.6 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}
