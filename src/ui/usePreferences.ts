import { useCallback, useEffect, useState } from 'react'
import type { Preferences } from '../domain/preferences'
import { loadPreferences, savePreferences } from './storage'

/** Preferencias de la interfaz: se leen al montar y se guardan cada vez que cambian. */
export function usePreferences() {
  const [prefs, setPrefs] = useState(loadPreferences)

  useEffect(() => savePreferences(prefs), [prefs])

  const setPref = useCallback(<K extends keyof Preferences>(key: K, value: Preferences[K]) => {
    setPrefs((p) => ({ ...p, [key]: value }))
  }, [])

  const togglePref = useCallback((key: keyof Preferences) => {
    setPrefs((p) => ({ ...p, [key]: !p[key] }))
  }, [])

  return { prefs, setPref, togglePref }
}
