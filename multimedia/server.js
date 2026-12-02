const http = require('http');
const { randomUUID } = require('crypto');
const { Server } = require('socket.io');
const mediasoup = require('mediasoup');

const PORT = 3000;
const ANNOUNCED_IP = '192.168.56.20';

const mediaCodecs = [
  { kind: 'audio', mimeType: 'audio/opus', clockRate: 48000, channels: 2 },
  { kind: 'video', mimeType: 'video/VP8', clockRate: 90000 },
];

const salas = new Map();
const transportes = new Map();

function leerCuerpo(req) {
  return new Promise((resolve, reject) => {
    let datos = '';
    req.on('data', (c) => (datos += c));
    req.on('end', () => {
      try {
        resolve(datos ? JSON.parse(datos) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

async function main() {
  const worker = await mediasoup.createWorker({
    logLevel: 'warn',
    rtcMinPort: 40000,
    rtcMaxPort: 49999,
  });
  worker.on('died', () => {
    console.error('El worker de Mediasoup murió');
    process.exit(1);
  });

  const server = http.createServer(async (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      res.statusCode = 204;
      return res.end();
    }
    try {
      if (req.method === 'POST' && req.url === '/emergencia') {
        const cuerpo = await leerCuerpo(req);
        const router = await worker.createRouter({ mediaCodecs });
        const salaId = randomUUID();
        salas.set(salaId, {
          router,
          origen: cuerpo.origen || 'desconocido',
          creada: new Date().toISOString(),
          productores: [],
        });
        console.log(`Sala creada ${salaId} para origen ${cuerpo.origen}`);
        res.end(JSON.stringify({ salaId }));
      } else if (req.method === 'GET' && req.url === '/salas') {
        const lista = [...salas].map(([id, s]) => ({ salaId: id, origen: s.origen, creada: s.creada }));
        res.end(JSON.stringify(lista));
      } else if (req.method === 'DELETE' && req.url.startsWith('/emergencia/')) {
        const id = req.url.split('/')[2];
        const sala = salas.get(id);
        if (!sala) {
          res.statusCode = 404;
          res.end(JSON.stringify({ error: 'la sala no existe' }));
          return;
        }
        sala.router.close();
        salas.delete(id);
        console.log(`Sala cerrada ${id}`);
        res.end(JSON.stringify({ cerrada: id }));
      } else {
        res.statusCode = 404;
        res.end(JSON.stringify({ error: 'ruta no válida' }));
      }
    } catch (err) {
      res.statusCode = 500;
      res.end(JSON.stringify({ error: err.message }));
    }
  });

  const io = new Server(server, { cors: { origin: '*' } });

  io.on('connection', (socket) => {
    console.log('Cliente conectado:', socket.id);
    socket.data.transportes = [];

    socket.on('getRtpCapabilities', ({ salaId }, callback) => {
      const sala = salas.get(salaId);
      if (!sala) return callback({ error: 'la sala no existe' });
      socket.data.salaId = salaId;
      callback(sala.router.rtpCapabilities);
    });

    socket.on('createTransport', async ({ direction }, callback) => {
      const sala = salas.get(socket.data.salaId);
      if (!sala) return callback({ error: 'primero únete a una sala' });
      const transport = await sala.router.createWebRtcTransport({
        listenIps: [{ ip: '0.0.0.0', announcedIp: ANNOUNCED_IP }],
        enableUdp: true,
        enableTcp: true,
        preferUdp: true,
      });
      transportes.set(transport.id, transport);
      socket.data.transportes.push(transport.id);
      socket.data[direction] = transport.id;
      callback({
        id: transport.id,
        iceParameters: transport.iceParameters,
        iceCandidates: transport.iceCandidates,
        dtlsParameters: transport.dtlsParameters,
      });
    });

    socket.on('connectTransport', async ({ transportId, dtlsParameters }, callback) => {
      const transport = transportes.get(transportId);
      if (!transport) return callback({ error: 'el transporte no existe' });
      await transport.connect({ dtlsParameters });
      callback({ ok: true });
    });

    socket.on('produce', async ({ transportId, kind, rtpParameters }, callback) => {
      const sala = salas.get(socket.data.salaId);
      const transport = transportes.get(transportId);
      if (!sala || !transport) return callback({ error: 'sala o transporte inválido' });
      const producer = await transport.produce({ kind, rtpParameters });
      sala.productores.push(producer);
      console.log(`Productor ${kind} ${producer.id} en sala ${socket.data.salaId}`);
      callback({ id: producer.id });
    });

    socket.on('consume', async ({ salaId, rtpCapabilities }, callback) => {
      const sala = salas.get(salaId);
      const transport = transportes.get(socket.data.recv);
      if (!sala || !transport) return callback({ error: 'sala o transporte de recepción inválido' });
      sala.productores = sala.productores.filter((p) => !p.closed);
      const consumidores = [];
      for (const producer of sala.productores) {
        if (!sala.router.canConsume({ producerId: producer.id, rtpCapabilities })) continue;
        const consumer = await transport.consume({ producerId: producer.id, rtpCapabilities, paused: false });
        consumidores.push({
          id: consumer.id,
          producerId: producer.id,
          kind: consumer.kind,
          rtpParameters: consumer.rtpParameters,
        });
      }
      callback(consumidores);
    });

    socket.on('disconnect', () => {
      for (const id of socket.data.transportes) {
        const t = transportes.get(id);
        if (t) {
          t.close();
          transportes.delete(id);
        }
      }
      console.log('Cliente desconectado:', socket.id);
    });
  });

  server.listen(PORT, () => console.log(`Servidor Mediasoup en puerto ${PORT}`));
}

main();
