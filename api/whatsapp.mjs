import {proxy} from '../server/proxy.mjs'
export const config={api:{bodyParser:false}}
export default (req,res)=>proxy(req,res,'whatsapp')
