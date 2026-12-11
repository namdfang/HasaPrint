import React from 'react';
import {
  DropshipOrderStatus,
  IssueStatus,
  NotificationType,
  Order,
  ORDER_IMPORT_COLUMNS,
  ORDER_IMPORT_HEADERS,
  OrderStatus,
  RoleType,
  TrackingStatus,
} from 'shared';
import { arrayRequiredImportDataOrderTracking } from '../constants/orderTracking';
import StatusBadge from '../components/common/StatusBadge';
import i18n from '@/i18n';

// Tool convert (PE/Cotik/PV → HS) dựng dòng theo tên cột cũ; xuất/copy thì đổi sang cột Import Order hiện tại
const IMPORT_COLUMN_BY_LEGACY = new Map(ORDER_IMPORT_COLUMNS.map((column) => [ORDER_IMPORT_HEADERS[column.key], column.header]));

export const importColumnLabel = (legacyHeader: string) => IMPORT_COLUMN_BY_LEGACY.get(legacyHeader) ?? legacyHeader;

export const toImportRow = (legacyHeaders: readonly string[], cells: readonly string[]) =>
  ORDER_IMPORT_COLUMNS.map(({ key }) => {
    const idx = legacyHeaders.indexOf(ORDER_IMPORT_HEADERS[key]);

    return idx >= 0 ? (cells[idx] ?? '') : '';
  });

export const renderNotificationType = (status: string) => {
  switch (status) {
    case NotificationType.Order:
      return <StatusBadge label="Order" variant="error" />;
    case NotificationType.System:
      return <StatusBadge label="System" variant="info" />;
    case NotificationType.Account:
      return <StatusBadge label="Account" variant="success" />;
    default:
      return null;
  }
};

export const renderStatusTracking = (status: string, className?: string) => {
  switch (status) {
    case TrackingStatus.Pending:
      return <StatusBadge label="Pending" variant="warning" className={className} />;
    case TrackingStatus.Created:
      return <StatusBadge label="Created" variant="info" className={className} />;
    case TrackingStatus.InTransit:
      return <StatusBadge label="In Transit" variant="info" className={className} />;
    case TrackingStatus.Delivered:
      return <StatusBadge label="Delivered" variant="success" className={className} />;
    case TrackingStatus.Error:
      return <StatusBadge label="Error" variant="error" className={className} />;
    case TrackingStatus.PickupHeld:
      return <StatusBadge label="Pickup Held" variant="info" className={className} />;
    case TrackingStatus.NotFound:
      return <StatusBadge label="Not Found" variant="error" className={className} />;
    case TrackingStatus.OutForDelivery:
      return <StatusBadge label="Out For Delivery" variant="info" className={className} />;
    default:
      return <StatusBadge label={status || 'N/A'} variant="neutral" className={className} />;
  }
};

export const renderStatusOrder = (status: string, className?: string, order?: Order) => {
  const sl = (label: string) => i18n.t(`orderStatus.${status}`, { defaultValue: label });
  switch (status) {
    case OrderStatus.NoArtwork:
      return <StatusBadge label={sl('No Artwork')} variant="error" className={className} />;
    case OrderStatus.Pending:
      return <StatusBadge label={sl('Pending')} variant="warning" className={className} />;
    case DropshipOrderStatus.Confirmed:
      return <StatusBadge label={sl('Confirmed')} variant="info" className={className} />;
    case OrderStatus.OnHold:
      return <StatusBadge label={sl('On Hold')} variant="info" className={className} />;
    case OrderStatus.Processing:
      return <StatusBadge label={sl('Processing')} variant="purple" className={className} />;
    case OrderStatus.InProduction:
      return <StatusBadge label={sl('In Production')} variant="purple" className={className} />;
    case OrderStatus.ShipOut:
      return <StatusBadge label={sl('Ship Out')} variant="info" className={className} />;
    case OrderStatus.ShipmentReceived:
      return <StatusBadge label={sl('Shipment Received')} variant="success" className={className} />;
    case DropshipOrderStatus.Adjustment:
      return <StatusBadge label={sl('Adjustment')} variant="warning" className={className} />;
    case DropshipOrderStatus.AdjustmentCompleted:
      return <StatusBadge label={sl('Adjustment Completed')} variant="success" className={className} />;
    case DropshipOrderStatus.Fulfillment:
      return <StatusBadge label={sl('Fulfillment')} variant="success" className={className} />;
    case OrderStatus.Manifest:
      return <StatusBadge label={sl('Manifest')} variant="neutral" className={className} />;
    case OrderStatus.USArrival:
      return <StatusBadge label={sl('US Arrival')} variant="info" className={className} />;
    case OrderStatus.CarrierReceived:
      return <StatusBadge label={sl('Carrier Received')} variant="info" className={className} />;
    case OrderStatus.Produced:
      return <StatusBadge label={sl('Produced')} variant="success" className={className} />;
    case OrderStatus.Packaging:
      return <StatusBadge label={sl('Packaging')} variant="success" className={className} />;
    case OrderStatus.PickupReady:
      return <StatusBadge label={sl('Pickup Ready')} variant="success" className={className} />;
    case OrderStatus.PreTransit:
      return <StatusBadge label={sl('Pre Transit')} variant="info" className={className} />;
    case OrderStatus.InTransit:
      return <StatusBadge label={sl('In Transit')} variant="info" className={className} />;
    case OrderStatus.PartiallyDelivered:
      return <StatusBadge label={sl('Partially Delivered')} variant="success" className={className} />;
    case OrderStatus.Delivered:
      return <StatusBadge label={sl('Delivered')} variant="success" className={className} />;
    case OrderStatus.Completed:
      return <StatusBadge label={sl('Completed')} variant="success" className={className} />;
    case OrderStatus.Canceled:
      return <StatusBadge label={sl('Cancelled')} variant="error" className={className} />;
    case OrderStatus.Refunded:
      return (
        <>
          <StatusBadge label={sl('Refunded')} variant="error" className={className} />
          {order?.refundAmount && (
            <p className="text-xs text-ink-secondary mt-1">
              {order.refundAmount}$ {order.refundPercentage ? ` (${order.refundPercentage}%)` : ''}
            </p>
          )}
          {order?.refundNote && <p className="text-xs text-destructive mt-0.5">{order.refundNote}</p>}
        </>
      );
    case OrderStatus.PartiallyRefunded:
      return <StatusBadge label={sl('Partially Refunded')} variant="error" className={className} />;
    case OrderStatus.Returned:
      return <StatusBadge label={sl('Returned')} variant="error" className={className} />;
    case OrderStatus.ArtworkError:
      return <StatusBadge label={sl('Artwork Error')} variant="error" className={className} />;
    case DropshipOrderStatus.OutForDelivery:
      return <StatusBadge label={sl('Out For Delivery')} variant="info" className={className} />;
    case DropshipOrderStatus.TrackingHold:
      return <StatusBadge label={sl('Tracking Hold')} variant="info" className={className} />;
    default:
      return <StatusBadge label="N/A" variant="neutral" className={className} />;
  }
};

export const renderStatusCancelOrder = (status: string, role?: string, className?: string) => {
  switch (status) {
    case OrderStatus.Pending:
      return <StatusBadge label="Cancelable" variant="success" className={className} />;
    case OrderStatus.Processing:
    case OrderStatus.InProduction:
      return (role === RoleType.Admin || role === RoleType.SuperAdmin) ? (
        <StatusBadge label="Cancelable" variant="success" className={className} />
      ) : (
        <StatusBadge label="Can't Cancel" variant="error" className={className} />
      );
    default:
      return <StatusBadge label="Can't Cancel" variant="error" className={className} />;
  }
};

export const renderStatusIssueOrder = (status: string, className?: string) => {
  switch (status) {
    case IssueStatus.Opening:
      return <StatusBadge label="Opening" variant="warning" className={className} />;
    case IssueStatus.Approved:
      return <StatusBadge label="Approved" variant="success" className={className} />;
    case IssueStatus.Rejected:
      return <StatusBadge label="Rejected" variant="error" className={className} />;
    case IssueStatus.OnHold:
      return <StatusBadge label="On Hold" variant="warning" className={className} />;
    case IssueStatus.Completed:
      return <StatusBadge label="Completed" variant="success" className={className} />;
    case IssueStatus.Cancelled:
      return <StatusBadge label="Cancelled" variant="error" className={className} />;
    default:
      return <StatusBadge label="N/A" variant="neutral" className={className} />;
  }
};

export const renderPriority = (status: number, className?: string) => {
  switch (status) {
    case 1:
      return <StatusBadge label="Low" variant="success" className={className} />;
    case 2:
      return <StatusBadge label="Medium" variant="warning" className={className} />;
    case 3:
      return <StatusBadge label="High" variant="error" className={className} />;
    default:
      return <StatusBadge label="Undefined" variant="neutral" className={className} />;
  }
};

export const checkValidOrderTrackingImport = (data: any) => {
  if (!data) return false;

  if (!data.trackingNumber && data.shippingLabelUrl) {
    return false;
  }

  if (data.shippingLabelUrl && !data.shippingLabelUrl.startsWith('https://')) return false;

  for (const field of arrayRequiredImportDataOrderTracking) {
    if (!Object.prototype.hasOwnProperty.call(data, field) || !data[field]) {
      return false;
    }
  }

  return true;
};
