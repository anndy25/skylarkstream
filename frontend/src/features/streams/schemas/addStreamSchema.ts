import * as yup from 'yup'

import type { AddStreamFormValues } from '@/features/streams/types'

export const ADD_STREAM_INITIAL_VALUES: AddStreamFormValues = { rtspUrl: '', name: '' }

export const addStreamSchema: yup.ObjectSchema<AddStreamFormValues> = yup.object({
  rtspUrl: yup
    .string()
    .trim()
    .required('Enter an RTSP stream URL.')
    .test('rtsp-url', 'Enter a valid rtsp:// or rtsps:// URL.', (value) => {
      if (!value) return false
      try {
        const parsed = new URL(value)
        return ['rtsp:', 'rtsps:'].includes(parsed.protocol) && Boolean(parsed.hostname)
      } catch {
        return false
      }
    }),
  name: yup.string().trim().max(64, 'Use 64 characters or fewer.').defined(),
})
