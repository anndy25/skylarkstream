import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { STREAMS_PER_PAGE } from "@/features/streams/constants";
import type { PaginationProps } from "./types";
import { cn } from "@/lib/utils";

export function Pagination({
  currentPage,
  totalPages,
  totalStreams,
  onPageChange,
}: PaginationProps) {
  if (totalPages <= 1) return null;

  const first = (currentPage - 1) * STREAMS_PER_PAGE + 1;
  const last = Math.min(currentPage * STREAMS_PER_PAGE, totalStreams);
  const pages = Array.from({ length: totalPages }, (_, index) => index + 1);

  return (
    <nav
      className="flex min-h-11 items-end justify-between gap-4 pt-3.5 max-sm:items-center max-sm:pt-4"
      aria-label="Stream pages"
    >
      <p className="m-0 font-mono text-[10px] tabular-nums text-zinc-500 max-sm:text-[9px]">
        Showing {first}–{last} of {totalStreams}
      </p>
      <div className="flex items-center gap-1 max-sm:gap-0.5">
        <Button
          className="h-[29px] min-w-[29px] px-2 text-[10px] text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 disabled:text-zinc-600 max-sm:w-[30px] max-sm:px-0 [&_svg]:size-[15px]"
          variant="ghost"
          size="sm"
          type="button"
          disabled={currentPage === 1}
          onClick={() => onPageChange(currentPage - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft size={15} />{" "}
          <span className="max-sm:hidden">Previous</span>
        </Button>
        <div
          className="flex items-center gap-1 max-sm:gap-0.5"
          aria-label={`Page ${currentPage} of ${totalPages}`}
        >
          {pages.map((page) => (
            <Button
              key={page}
              className={cn(
                "h-[29px] min-w-[29px] px-2 text-[10px] text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 max-sm:min-w-[27px] max-sm:px-1.5",
                page === currentPage &&
                  "bg-zinc-100 text-zinc-950 hover:bg-white hover:text-zinc-950",
              )}
              variant="ghost"
              size="sm"
              type="button"
              aria-current={page === currentPage ? "page" : undefined}
              aria-label={`Page ${page}`}
              onClick={() => onPageChange(page)}
            >
              {page}
            </Button>
          ))}
        </div>
        <Button
          className="h-[29px] min-w-[29px] px-2 text-[10px] text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 disabled:text-zinc-600 max-sm:w-[30px] max-sm:px-0 [&_svg]:size-[15px]"
          variant="ghost"
          size="sm"
          type="button"
          disabled={currentPage === totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          aria-label="Next page"
        >
          <span className="max-sm:hidden">Next</span> <ChevronRight size={15} />
        </Button>
      </div>
    </nav>
  );
}
