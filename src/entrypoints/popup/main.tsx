import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import '@/styles.css'
import { applyCachedTheme } from '@/lib/theme'
import { Popup } from './Popup'

applyCachedTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Popup />
  </StrictMode>
)
