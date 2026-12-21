import express from 'express'
import {photoApi} from './api.mjs'
const app=express()
app.use('/api',photoApi())
app.use(express.static('dist'))
const port=Number(process.env.PORT||3000)
app.listen(port,()=>console.log('NÉRA sur le port '+port))
