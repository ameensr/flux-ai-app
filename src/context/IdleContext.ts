import { createContext, useContext } from 'react'

export type RegisterOperationFn = (key: string) => () => void

export const IdleContext = createContext<RegisterOperationFn>(() => () => {})

export function useRegisterActiveOperation(): RegisterOperationFn {
  return useContext(IdleContext)
}
