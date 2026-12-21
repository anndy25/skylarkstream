import * as yup from "yup";

import type { AddStreamFormValues } from "@/features/streams/components/AddStreamDialog/types";

export const addStreamSchema: yup.ObjectSchema<AddStreamFormValues> =
  yup.object({
    rtspUrl: yup
      .string()
      .trim()
      .required("Enter an RTSP stream URL.")
      .test("rtsp-url", "Enter a valid rtsp:// or rtsps:// URL.", (value) => {
        if (!value) return false;
        try {
          const parsed = new URL(value);
          return (
            ["rtsp:", "rtsps:"].includes(parsed.protocol) &&
            Boolean(parsed.hostname)
          );
        } catch {
          return false;
        }
      }),
    name: yup
      .string()
      .trim()
      .required("Enter a stream name.")
      .max(35, "Use 35 characters or fewer."),
  });
