/** Kept for the browser tab only. See "Open decisions" in docs/api-contract.md. */
const KEY = 'servicepulse.token'

export const getToken = () => sessionStorage.getItem(KEY)
export const setToken = (token: string) => sessionStorage.setItem(KEY, token)
export const clearToken = () => sessionStorage.removeItem(KEY)
