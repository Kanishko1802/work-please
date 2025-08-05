const { PeerServer } = require('peer');

const peerServer = PeerServer({
  port: 9000,
  path: '/',
  host: '0.0.0.0' // 👈 allows LAN access
});

console.log(`✅ PeerJS server running at http://192.168.0.105:9000`);
