import { scoped, store } from '../server/store.js'
import { handler } from '../server/handler.js'
export default handler(scoped(store, process.env), process.env)
