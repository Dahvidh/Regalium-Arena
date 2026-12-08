import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import DevilsTrial from './DevilsTrial';
import './style.css';

const CurrentExperience = window.location.pathname.startsWith('/devils-trial') ? DevilsTrial : App;
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><CurrentExperience /></React.StrictMode>
);
