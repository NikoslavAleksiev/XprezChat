const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const fs = require('fs');
const https = require('https');

const app = express();

const key = fs.readFileSync('./data/cert.key');
const cert = fs.readFileSync('./data/cert.crt');
const proxyServer = https.createServer({key, cert}, app);

app.use('/api', createProxyMiddleware({
    target: 'https://localhost:8000', 
    changeOrigin: true,
    secure: false, 
    ws: true,       
    logLevel: 'debug'  
}));

app.use(express.static(__dirname));

proxyServer.listen(5500, () => {
    console.log('Proxy server running on https://localhost:5500');
    console.log('Proxying /api/* requests to https://localhost:8000');
});