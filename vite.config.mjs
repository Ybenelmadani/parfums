import react from '@vitejs/plugin-react'
import {photoApi} from './api.mjs'
function setup(server){server.middlewares.use('/api',photoApi())}
export default {plugins:[react(),{name:'photos',configureServer:setup,configurePreviewServer:setup}],server:{watch:{ignored:['**/photos/**']}}}
