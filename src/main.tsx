import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { syncSongs } from './lib/songs'
import { syncSetlists } from './lib/setlists'

// skini pjesme na telefon čim se aplikacija otvori
syncSongs()
syncSetlists()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
