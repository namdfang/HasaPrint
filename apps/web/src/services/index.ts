import { auth } from './auth';
import { order } from './order';
import { catalog } from './catalogs';
import { roles } from './roles';
import { customRoles } from './custom-roles';
import { artworks } from './artworks';
import { product } from './product';
import { upload } from './upload';
import { transactions } from './transactions';
import { users } from './users';
import { providers } from './providers';
import { stores } from './stores';
import { issue } from './issue';
import { exports } from './export';
import { cache } from './cache';
import { departments } from './departments';
import { notifications } from './notifications';
import { actions } from './actions';
import { webhooks } from './webhooks';
import { mailHistory } from './mailHistory';
import { mailTemplates } from './mailTemplate';
import { trackings } from './tracking';
import { referrer } from './referrer';
import { dropShipOrder } from './dropship-order';
import { pricing } from './pricing';
import { stockOrder } from './stock-order';
import { systemConfig } from './system-config';
import { feedback } from './feedback';
import { apiKey } from './apiKey';
import { labelMerge } from './labelMerge';
import { tool } from './tool';
import { supplierCatalog } from './supplierCatalog';
import { nexus } from './nexus';

export const RepositoryRemote = {
  supplierCatalog,
  auth,
  order,
  dropShipOrder,
  catalog,
  roles,
  artworks,
  product,
  upload,
  transactions,
  users,
  providers,
  stores,
  issue,
  exports,
  cache,
  departments,
  notifications,
  actions,
  webhooks,
  mailHistory,
  mailTemplates,
  trackings,
  customRoles,
  pricing,
  referrer,
  stockOrder,
  systemConfig,
  feedback,
  apiKey,
  labelMerge,
  tool,
  nexus,
};
