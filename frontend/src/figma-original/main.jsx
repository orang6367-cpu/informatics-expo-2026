import React from 'react';
import { createRoot } from 'react-dom/client';
import ExactFigmaApp from './ExactFigmaApp.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode><ExactFigmaApp /></React.StrictMode>
);
