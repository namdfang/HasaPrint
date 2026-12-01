export const checkValidTrackingImport = (data: any) => {
  if (!data) return false;

  if (!data.trackingNumber || !data.orderId || !data.startDate) {
    return false;
  }

  return true;
};
