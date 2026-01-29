// src/utils/waitUntil.ts
export function waitUntil(
    predicate: () => any,
    interval = 50,
    timeout = 5000
): Promise<void> {
    return new Promise((resolve, reject) => {
        const start = Date.now()
        const timer = setInterval(() => {
            try {
                if (predicate()) {
                    clearInterval(timer)
                    resolve()
                    return
                }
                if (Date.now() - start > timeout) {
                    clearInterval(timer)
                    reject(new Error(`waitUntil timeout after ${timeout}ms`))
                }
            } catch (e) {
                clearInterval(timer)
                reject(e)
            }
        }, interval)
    })
}