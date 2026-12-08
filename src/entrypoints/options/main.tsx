import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import '@/styles.css'
import { applyCachedTheme } from '@/lib/theme'
import { Options } from './Options'

applyCachedTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Options />
  </StrictMode>
)
