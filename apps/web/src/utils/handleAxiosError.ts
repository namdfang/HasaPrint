import axios, { AxiosError, HttpStatusCode } from 'axios';
import { toast } from 'sonner';

import { translateApiError } from '@/i18n/apiError';

const UNKNOWN = 'Unknown error occurred!';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const handleAxiosError = (error: any) => {
  if (axios.isAxiosError(error)) {
    if (error?.response?.status === HttpStatusCode.Forbidden) {
      toast.error(translateApiError('Forbidden'));
    } else {
      toast.error(translateApiError(error?.response?.data?.message || error?.message || UNKNOWN));
    }
  }

  if (error instanceof AxiosError) {
    return translateApiError(error.response?.data?.message || UNKNOWN);
  }

  return translateApiError(error?.message || UNKNOWN);
};
