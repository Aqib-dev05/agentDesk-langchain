import { useContext } from 'react'
import { AuthContext, ThemeContext, ToastContext } from './contexts.js'

function useRequired(context, name) {
  const value = useContext(context)
  if (!value) throw new Error(`${name} must be used inside its provider`)
  return value
}

export const useAuth = () => useRequired(AuthContext, 'useAuth')
export const useToast = () => useRequired(ToastContext, 'useToast')
export const useTheme = () => useRequired(ThemeContext, 'useTheme')
