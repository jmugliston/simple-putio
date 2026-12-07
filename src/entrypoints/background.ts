import { browser } from 'wxt/browser'
import { defineBackground } from 'wxt/utils/define-background'

import {
  BADGE_ALARM,
  CONTEXT_MENU_ID,
  createContextMenu,
  linksFromClick,
  refreshBadge,
  scheduleBadgeAlarm,
  sendToPutio,
  type RuntimeMessage,
} from '@/lib/background'
import {
  accessTokenItem,
  migrateLegacyToken,
  settingsItem,
} from '@/lib/storage'

export default defineBackground({
  type: 'module',
  main() {
    browser.runtime.onInstalled.addListener(async () => {
      await createContextMenu()
      await migrateLegacyToken()
      await scheduleBadgeAlarm()
      await refreshBadge()
    })

    browser.runtime.onStartup.addListener(async () => {
      await scheduleBadgeAlarm()
      await refreshBadge()
    })

    browser.contextMenus.onClicked.addListener((info) => {
      if (info.menuItemId === CONTEXT_MENU_ID) {
        void sendToPutio(linksFromClick(info))
      }
    })

    browser.alarms.onAlarm.addListener((alarm) => {
      if (alarm.name === BADGE_ALARM) void refreshBadge()
    })

    browser.runtime.onMessage.addListener((message: RuntimeMessage) => {
      if (message?.type === 'refresh-badge') void refreshBadge()
    })

    // Logging in/out and changing settings take effect immediately
    accessTokenItem.watch(() => void refreshBadge())
    settingsItem.watch(async () => {
      await scheduleBadgeAlarm()
      await refreshBadge()
    })
  },
})
