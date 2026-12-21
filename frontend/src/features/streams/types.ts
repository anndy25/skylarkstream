export type StreamRecord = {
  id: string;
  name: string;
  rtspUrl: string;
  createdAt: string;
};

export type StreamDraft = {
  name?: string;
  rtspUrl: string;
};
