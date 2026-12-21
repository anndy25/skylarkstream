import { Formik } from "formik";
import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAddStreamForm } from "./hooks/useAddStreamForm";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { AddStreamDialogProps } from "./types";
import { cn } from "@/lib/utils";

export function AddStreamDialog({
  open,
  onOpenChange,
  onAddStream,
}: AddStreamDialogProps) {
  const { initialValues, validationSchema, handleSubmit } = useAddStreamForm(
    onAddStream,
    onOpenChange,
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[440px] gap-[18px] rounded-xl border-zinc-800 bg-[#141416] p-6 text-zinc-100 sm:rounded-xl">
        <DialogHeader className="gap-[7px] pr-4">
          <div
            className="grid mb-1 border rounded-lg size-8 place-items-center border-zinc-700 bg-zinc-900 text-zinc-200"
            aria-hidden="true"
          >
            <Plus size={18} />
          </div>
          <DialogTitle className="text-base text-zinc-100">
            Add a camera stream
          </DialogTitle>
          <DialogDescription className="text-[11px] leading-relaxed text-zinc-400">
            Enter the RTSP address for the camera you want to monitor.
          </DialogDescription>
        </DialogHeader>

        <Formik
          key={open ? "open" : "closed"}
          initialValues={initialValues}
          validationSchema={validationSchema}
          onSubmit={handleSubmit}
        >
          {({
            values,
            errors,
            touched,
            handleBlur,
            handleChange,
            handleSubmit,
            isSubmitting,
            resetForm,
          }) => (
            <form
              className="flex flex-col gap-[17px]"
              noValidate
              onSubmit={handleSubmit}
              onReset={() => resetForm()}
            >
              <label
                className="flex flex-col gap-[7px] text-[11px] font-medium text-zinc-300"
                htmlFor="stream-url"
              >
                <span>
                  RTSP URL{" "}
                  <span className="text-red-400" aria-hidden="true">
                    *
                  </span>
                </span>
                <input
                  autoFocus
                  autoComplete="url"
                  id="stream-url"
                  name="rtspUrl"
                  placeholder="rtsp://camera.local:554/live"
                  value={values.rtspUrl}
                  onBlur={handleBlur}
                  onChange={handleChange}
                  className={cn(
                    "h-[38px] w-full rounded-md border border-zinc-700 bg-[#0f0f11] px-[11px] font-mono text-[10px] font-normal text-zinc-200 placeholder:text-zinc-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500",
                    touched.rtspUrl && errors.rtspUrl && "border-red-400",
                  )}
                  aria-invalid={Boolean(touched.rtspUrl && errors.rtspUrl)}
                  aria-describedby={
                    touched.rtspUrl && errors.rtspUrl
                      ? "stream-url-error"
                      : "stream-url-help"
                  }
                />
                {touched.rtspUrl && errors.rtspUrl ? (
                  <span
                    className="text-[10px] font-normal leading-snug text-red-400"
                    id="stream-url-error"
                    role="alert"
                  >
                    {errors.rtspUrl}
                  </span>
                ) : (
                  <span
                    className="text-[10px] font-normal leading-snug text-zinc-500"
                    id="stream-url-help"
                  >
                    Use rtsp:// or rtsps://.
                  </span>
                )}
              </label>

              <label
                className="flex flex-col gap-[7px] text-[11px] font-medium text-zinc-300"
                htmlFor="stream-name"
              >
                <span>
                  Stream name{" "}
                  <span className="ml-1 text-[10px] font-normal text-zinc-500">
                    Optional
                  </span>
                </span>
                <input
                  autoComplete="off"
                  id="stream-name"
                  maxLength={64}
                  name="name"
                  placeholder="North Gate"
                  value={values.name}
                  onBlur={handleBlur}
                  onChange={handleChange}
                  className={cn(
                    "h-[38px] w-full rounded-md border border-zinc-700 bg-[#0f0f11] px-[11px] font-mono text-[10px] font-normal text-zinc-200 placeholder:text-zinc-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500",
                    touched.name && errors.name && "border-red-400",
                  )}
                  aria-invalid={Boolean(touched.name && errors.name)}
                  aria-describedby={
                    touched.name && errors.name
                      ? "stream-name-error"
                      : undefined
                  }
                />
                {touched.name && errors.name && (
                  <span
                    className="text-[10px] font-normal leading-snug text-red-400"
                    id="stream-name-error"
                    role="alert"
                  >
                    {errors.name}
                  </span>
                )}
              </label>

              <div className="flex justify-end gap-2 pt-0.5">
                <Button
                  className="h-[34px] rounded-md text-[11px] text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                  type="button"
                  variant="ghost"
                  onClick={() => onOpenChange(false)}
                >
                  Cancel
                </Button>
                <Button
                  className="h-[34px] rounded-md bg-zinc-100 text-[11px] font-semibold text-zinc-950 hover:bg-white"
                  disabled={isSubmitting}
                  type="submit"
                >
                  <Plus size={15} /> Add stream
                </Button>
              </div>
            </form>
          )}
        </Formik>
      </DialogContent>
    </Dialog>
  );
}
