import { store } from '../server/store.js'
import { handler } from '../server/handler.js'
export default handler(store, process.env)
