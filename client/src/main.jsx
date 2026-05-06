import React from 'react';
import ReactDOM from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';

import App from './App.jsx';
import { store } from './app/store.js';
import { fetchCurrentUser } from './features/auth/authSlice.js';
import { getAccessToken } from './lib/api.js';
import { bootstrapTheme } from './lib/useTheme.js';
import './index.css';

bootstrapTheme();

// Hydratation : si un token traîne en localStorage, on récupère l'user au boot
if (getAccessToken()) {
  store.dispatch(fetchCurrentUser());
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </Provider>
  </React.StrictMode>,
);
