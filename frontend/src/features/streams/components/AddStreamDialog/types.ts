import type { StreamDraft } from "@/features/streams/types";

export type AddStreamDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAddStream: (draft: StreamDraft) => unknown;
};

export type AddStreamFormValues = {
  rtspUrl: string;
  name: string;
};
