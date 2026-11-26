import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import 'leaflet/dist/leaflet.css';
import './styles.css';
import App from './App';
import { appliquerTheme, themeCourant } from './utils/theme';

appliquerTheme(themeCourant());
import { AuthProvider } from './context/AuthContext';
import { DialogueProvider } from './context/DialogueContext';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <DialogueProvider>
          <App />
        </DialogueProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
