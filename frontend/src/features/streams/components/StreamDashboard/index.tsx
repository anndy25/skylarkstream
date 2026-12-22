import { AddStreamDialog } from "@/features/streams/components/AddStreamDialog";
import { Pagination } from "@/features/streams/components/Pagination";
import { StreamGrid } from "@/features/streams/components/StreamGrid";
import { DashboardHeader } from "./components/DashboardHeader";
import { EmptyStreamState } from "./components/EmptyStreamState";
import { LoadingState } from "./components/LoadingState";
import { useStreamDashboard } from "./hooks/useStreamDashboard";
import { cn } from "@/lib/utils";

export function StreamDashboard() {
  const dashboard = useStreamDashboard();

  if (!dashboard.isHydrated) return <LoadingState />;

  return (
    <div className="flex min-h-screen flex-col bg-[#0a0a0b] font-sans text-zinc-100">
      <DashboardHeader
        focusedStream={dashboard.focusedStream}
        streamCount={dashboard.streams.length}
        liveCount={dashboard.connectionCounts.live}
        activeCount={dashboard.connectionCounts.active}
        failedCount={dashboard.connectionCounts.failed}
        onBack={dashboard.returnToGrid}
        onAdd={dashboard.openAddDialog}
      />

      <main
        className={cn(
          "flex min-h-[calc(100vh-4rem)] flex-1 flex-col",
          dashboard.focusedStream
            ? "h-[calc(100vh-4rem)] min-h-0 p-0"
            : "p-3 sm:p-4 lg:p-6 xl:h-[calc(100vh-4rem)]",
        )}
      >
        {dashboard.hydrationHadError && (
          <div
            className="mx-auto mb-3 w-full max-w-[720px] rounded-lg border border-amber-900 bg-amber-950/50 px-3 py-2.5 text-xs text-amber-400"
            role="status"
          >
            Saved stream data could not be read. The local stream list has been
            reset.
          </div>
        )}

        {dashboard.streams.length === 0 ? (
          <EmptyStreamState onAdd={dashboard.openAddDialog} />
        ) : (
          <>
            <StreamGrid
              streams={dashboard.visibleStreams}
              focusedStreamId={dashboard.focusedStream?.id}
              onOpen={dashboard.setFocusedStreamId}
              onRemove={dashboard.handleRemoveStream}
            />
            {!dashboard.focusedStream && (
              <Pagination
                currentPage={dashboard.currentPage}
                totalPages={dashboard.totalPages}
                totalStreams={dashboard.streams.length}
                onPageChange={dashboard.setCurrentPage}
              />
            )}
          </>
        )}
      </main>

      <AddStreamDialog
        open={dashboard.addDialogOpen}
        onOpenChange={dashboard.setAddDialogOpen}
        onAddStream={dashboard.addStream}
      />
    </div>
  );
}
