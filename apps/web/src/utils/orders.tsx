import React from 'react';
import {
  DropshipOrderStatus,
  IssueStatus,
  NotificationType,
  Order,
  OrderStatus,
  RoleType,
  TrackingStatus,
} from 'shared';
import { arrayRequiredImportDataOrderTracking } from '../constants/orderTracking';
import StatusBadge from '../components/common/StatusBadge';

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
  switch (status) {
    case OrderStatus.NoArtwork:
      return <StatusBadge label="No Artwork" variant="error" className={className} />;
    case OrderStatus.Pending:
      return <StatusBadge label="Pending" variant="warning" className={className} />;
    case DropshipOrderStatus.Confirmed:
      return <StatusBadge label="Confirmed" variant="info" className={className} />;
    case OrderStatus.OnHold:
      return <StatusBadge label="On Hold" variant="info" className={className} />;
    case OrderStatus.Processing:
      return <StatusBadge label="Processing" variant="purple" className={className} />;
    case OrderStatus.InProduction:
      return <StatusBadge label="In Production" variant="purple" className={className} />;
    case OrderStatus.ShipOut:
      return <StatusBadge label="Ship Out" variant="info" className={className} />;
    case OrderStatus.ShipmentReceived:
      return <StatusBadge label="Shipment Received" variant="success" className={className} />;
    case DropshipOrderStatus.Adjustment:
      return <StatusBadge label="Adjustment" variant="warning" className={className} />;
    case DropshipOrderStatus.AdjustmentCompleted:
      return <StatusBadge label="Adjustment Completed" variant="success" className={className} />;
    case DropshipOrderStatus.Fulfillment:
      return <StatusBadge label="Fulfillment" variant="success" className={className} />;
    case OrderStatus.Manifest:
      return <StatusBadge label="Manifest" variant="neutral" className={className} />;
    case OrderStatus.USArrival:
      return <StatusBadge label="US Arrival" variant="info" className={className} />;
    case OrderStatus.CarrierReceived:
      return <StatusBadge label="Carrier Received" variant="info" className={className} />;
    case OrderStatus.Produced:
      return <StatusBadge label="Produced" variant="success" className={className} />;
    case OrderStatus.Packaging:
      return <StatusBadge label="Packaging" variant="success" className={className} />;
    case OrderStatus.PickupReady:
      return <StatusBadge label="Pickup Ready" variant="success" className={className} />;
    case OrderStatus.PreTransit:
      return <StatusBadge label="Pre Transit" variant="info" className={className} />;
    case OrderStatus.InTransit:
      return <StatusBadge label="In Transit" variant="info" className={className} />;
    case OrderStatus.PartiallyDelivered:
      return <StatusBadge label="Partially Delivered" variant="success" className={className} />;
    case OrderStatus.Delivered:
      return <StatusBadge label="Delivered" variant="success" className={className} />;
    case OrderStatus.Completed:
      return <StatusBadge label="Completed" variant="success" className={className} />;
    case OrderStatus.Canceled:
      return <StatusBadge label="Cancelled" variant="error" className={className} />;
    case OrderStatus.Refunded:
      return (
        <>
          <StatusBadge label="Refunded" variant="error" className={className} />
          {order?.refundAmount && (
            <p className="text-xs text-ink-secondary mt-1">
              {order.refundAmount}$ {order.refundPercentage ? ` (${order.refundPercentage}%)` : ''}
            </p>
          )}
          {order?.refundNote && <p className="text-xs text-destructive mt-0.5">{order.refundNote}</p>}
        </>
      );
    case OrderStatus.PartiallyRefunded:
      return <StatusBadge label="Partially Refunded" variant="error" className={className} />;
    case OrderStatus.Returned:
      return <StatusBadge label="Returned" variant="error" className={className} />;
    case OrderStatus.ArtworkError:
      return <StatusBadge label="Artwork Error" variant="error" className={className} />;
    case DropshipOrderStatus.OutForDelivery:
      return <StatusBadge label="Out For Delivery" variant="info" className={className} />;
    case DropshipOrderStatus.TrackingHold:
      return <StatusBadge label="Tracking Hold" variant="info" className={className} />;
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
