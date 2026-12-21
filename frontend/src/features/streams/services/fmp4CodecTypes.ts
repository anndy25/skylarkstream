export type Fmp4Box = {
  type: string;
  start: number;
  payloadStart: number;
  end: number;
};

export type AvcConfiguration = {
  sampleType: string;
  box: Fmp4Box;
};
