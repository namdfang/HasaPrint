import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import ContactFloatingButton from './components/contact/ContactFloatingButton';
import Loading from './components/loading';
import { PATHS } from './constants/paths';
import { isSellerBlockedPath } from './constants/role';
import { routerConfig } from './constants/routerConfig';
import MainLayout from './layouts/mainLayout/MainLayout';
import ForgotPassword from './pages/login/ForgotPassword';
import Login from './pages/login/index';
import NotFound from './pages/errors/NotFound';
import { useAuthStore } from './store/authStore';
import Register from './pages/register';

const DevelopersLayout = lazy(() => import('./pages/developers/DevelopersLayout'));
const DevIntroduction = lazy(() => import('./pages/developers/sections/Introduction'));
const DevAuthentication = lazy(() => import('./pages/developers/sections/Authentication'));
const DevEnvironments = lazy(() => import('./pages/developers/sections/Environments'));
const DevRateLimits = lazy(() => import('./pages/developers/sections/RateLimits'));
const DevErrors = lazy(() => import('./pages/developers/sections/Errors'));
const DevWebhooks = lazy(() => import('./pages/developers/sections/Webhooks'));
const DevPing = lazy(() => import('./pages/developers/endpoints/PingEndpoint'));
const DevListVariants = lazy(() => import('./pages/developers/endpoints/ListVariants'));
const DevGetVariant = lazy(() => import('./pages/developers/endpoints/GetVariant'));
const DevLookupVariants = lazy(() => import('./pages/developers/endpoints/LookupVariants'));
const DevListOrders = lazy(() => import('./pages/developers/endpoints/ListOrders'));
const DevGetOrder = lazy(() => import('./pages/developers/endpoints/GetOrder'));
const DevCreateOrder = lazy(() => import('./pages/developers/endpoints/CreateOrder'));
const DevCancelOrder = lazy(() => import('./pages/developers/endpoints/CancelOrder'));
// Playground giao diện cho redesign — chỉ có ở dev, production không có route và không bundle trang này.
const DevUiPlayground = import.meta.env.DEV ? lazy(() => import('./pages/dev-ui')) : null;

function PrivateRoute() {
  const location = useLocation();
  const { profile } = useAuthStore();

  // Khách chưa đăng nhập chỉ vào được: about-us, catalog và trang chi tiết sản phẩm (vẫn render trong MainLayout để có TopNav)
  const isPublicPath =
    location.pathname === PATHS.ABOUT ||
    location.pathname === PATHS.CATALOG ||
    location.pathname.startsWith('/product/');

  if (!profile) {
    if (isPublicPath) {
      return <Outlet />;
    }

    return <Navigate to={PATHS.LOGIN} />;
  }

  if (location.pathname === '/' || location.pathname === '') {
    return <Navigate to="/dashboard" />;
  }

  // Seller/SellerManager không được vào các trang trong SELLER_BLOCKED_PATHS (kể cả gõ URL) → 404
  if (isSellerBlockedPath(profile.role?.name, location.pathname)) {
    return <Navigate to={PATHS.ERROR_404} replace />;
  }

  return <Outlet />;
}

/** Route công khai nhưng cấm Seller/SellerManager (SELLER_BLOCKED_PREFIXES) → 404. */
function SellerBlockedGuard({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const { profile } = useAuthStore();
  if (isSellerBlockedPath(profile?.role?.name, location.pathname)) {
    return <Navigate to={PATHS.ERROR_404} replace />;
  }
  return <>{children}</>;
}

function App() {
  const routerConfigCustom = routerConfig;

  return (
    <BrowserRouter basename={import.meta.env.VITE_PROD ? '/app' : ''}>
      <Routes>
        <Route path="/" element={<PrivateRoute />}>
          <Route path="/" element={<MainLayout />}>
            {routerConfigCustom.map((route) => (
              <Route
                key={route.path}
                path={route.path}
                element={
                  <Suspense fallback={<Loading />}>
                    <route.component />
                  </Suspense>
                }
              />
            ))}
          </Route>
        </Route>
        <Route
          path="/developers"
          element={
            <SellerBlockedGuard>
              <Suspense fallback={<Loading />}>
                <DevelopersLayout />
              </Suspense>
            </SellerBlockedGuard>
          }
        >
          <Route index element={<Suspense fallback={<Loading />}><DevIntroduction /></Suspense>} />
          <Route path="authentication" element={<Suspense fallback={<Loading />}><DevAuthentication /></Suspense>} />
          <Route path="environments" element={<Suspense fallback={<Loading />}><DevEnvironments /></Suspense>} />
          {/* <Route path="rate-limits" element={<Suspense fallback={<Loading />}><DevRateLimits /></Suspense>} /> */}
          <Route path="errors" element={<Suspense fallback={<Loading />}><DevErrors /></Suspense>} />
          <Route path="webhooks" element={<Suspense fallback={<Loading />}><DevWebhooks /></Suspense>} />
          <Route path="endpoints/ping" element={<Suspense fallback={<Loading />}><DevPing /></Suspense>} />
          <Route path="endpoints/list-variants" element={<Suspense fallback={<Loading />}><DevListVariants /></Suspense>} />
          <Route path="endpoints/get-variant" element={<Suspense fallback={<Loading />}><DevGetVariant /></Suspense>} />
          <Route path="endpoints/lookup-variants" element={<Suspense fallback={<Loading />}><DevLookupVariants /></Suspense>} />
          <Route path="endpoints/list-orders" element={<Suspense fallback={<Loading />}><DevListOrders /></Suspense>} />
          <Route path="endpoints/get-order" element={<Suspense fallback={<Loading />}><DevGetOrder /></Suspense>} />
          <Route path="endpoints/create-order" element={<Suspense fallback={<Loading />}><DevCreateOrder /></Suspense>} />
          <Route path="endpoints/cancel-order" element={<Suspense fallback={<Loading />}><DevCancelOrder /></Suspense>} />
        </Route>
        {DevUiPlayground && (
          <Route path="/dev/ui" element={<Suspense fallback={<Loading />}><DevUiPlayground /></Suspense>} />
        )}
        <Route path={PATHS.LOGIN} element={<Login />} />
        <Route path={PATHS.REGISTER} element={<Register />} />
        {/* <Route path={PATHS.FORGOT_PASSWORD} element={<ForgotPassword />} /> */}
        <Route path={PATHS.ERROR_404} element={<NotFound />} />
        <Route path={PATHS.ANY} element={<Navigate to={PATHS.ERROR_404} />} />
      </Routes>
      {/* Nút liên hệ Telegram nổi — mount cấp App để hiện ở MỌI trang, kể cả chưa đăng nhập (login, catalog khách...) */}
      <ContactFloatingButton />
    </BrowserRouter>
  );
}
export default App;
