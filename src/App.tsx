import { BrowserRouter } from 'react-router-dom';
import { AppStoreProvider } from './app/IdStoreContext';
import { AppRoutes } from './app/routes';

export default function App() {
  return (
    <AppStoreProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppStoreProvider>
  );
}
