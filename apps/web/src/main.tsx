import React from 'react';
import ReactDOM from 'react-dom/client';
import { Toaster } from 'sonner';
import { TooltipProvider } from './components/ui/tooltip';
import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import weekday from 'dayjs/plugin/weekday';
import localeData from 'dayjs/plugin/localeData';
import './i18n';
import App from './App';
import './assets/styles/index.css';
import './theme/globals.css';
import { useThemeStore } from './store/themeStore';

dayjs.extend(customParseFormat);
dayjs.extend(weekday);
dayjs.extend(localeData);

function Root() {
  const mode = useThemeStore((s) => s.mode);
  return (
    <>
      <TooltipProvider delayDuration={200}>
        <App />
      </TooltipProvider>
      <Toaster
        position="top-center"
        richColors
        theme={mode}
        toastOptions={{ className: 'font-sans' }}
      />
    </>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  // <React.StrictMode>
  <Root />,
  // </React.StrictMode>,
);
