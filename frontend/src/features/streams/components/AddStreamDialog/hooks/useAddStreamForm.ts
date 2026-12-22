import { useCallback } from "react";
import type { FormikHelpers } from "formik";

import { ADD_STREAM_INITIAL_VALUES } from "@/features/streams/components/AddStreamDialog/constants";
import type { AddStreamFormValues } from "@/features/streams/components/AddStreamDialog/types";
import { addStreamSchema } from "@/features/streams/schemas/addStreamSchema";
import type { StreamDraft } from "@/features/streams/types";

export function useAddStreamForm(
  onAddStream: (draft: StreamDraft) => unknown,
  onOpenChange: (open: boolean) => void,
) {
  const handleSubmit = useCallback(
    (
      values: AddStreamFormValues,
      helpers: FormikHelpers<AddStreamFormValues>,
    ) => {
      const added = onAddStream({
        rtspUrl: values.rtspUrl.trim(),
        name: values.name.trim(),
      });
      if (added === null || added === false) {
        helpers.setFieldError("rtspUrl", "This stream has already been added.");
        helpers.setSubmitting(false);
        return;
      }
      helpers.resetForm();
      onOpenChange(false);
    },
    [onAddStream, onOpenChange],
  );

  return {
    initialValues: ADD_STREAM_INITIAL_VALUES,
    validationSchema: addStreamSchema,
    handleSubmit,
  };
}
