import index from "../index.html"

const isDev = process.env.NODE_ENV !== 'production'
const port = Number(process.env.PORT) || (isDev ? 3000 : 8080)

Bun.serve({
  port,
  routes: {
    "/": index,
  },
  development: isDev ? { hmr: true, console: true } : false,
})

console.log(`Server running on port ${port}`)
