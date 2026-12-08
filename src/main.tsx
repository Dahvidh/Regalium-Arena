import React from 'react';
import ReactDOM from 'react-dom/client';
import DevilsTrial from './DevilsTrial';
import './style.css';

// Devil's Trial replaces the previous 3D arena as the primary Regalium Arcade experience.
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><DevilsTrial /></React.StrictMode>
);
