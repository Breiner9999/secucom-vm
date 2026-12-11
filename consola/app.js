import { Device } from 'mediasoup-client';
import { io } from 'socket.io-client';

const SERVIDOR = 'http://192.168.56.20:3000';
const log = (texto) => { document.getElementById('log').textContent += texto + '\n'; };

window.cargarSalas = async () => {
  const res = await fetch(SERVIDOR + '/salas');
  const salas = await res.json();
  const div = document.getElementById('salas');
  div.innerHTML = '';
  if (salas.length === 0) { div.textContent = 'No hay emergencias activas'; return; }
  salas.forEach((s) => {
    const b = document.createElement('button');
    b.textContent = `Sala ${s.salaId} (origen ${s.origen})`;
    b.onclick = () => unirse(s.salaId);
    div.appendChild(b);
  });
};

function unirse(salaId) {
  const socket = io(SERVIDOR);
  socket.on('connect', () => {
    log(`Conectado al servidor, id ${socket.id}`);
    socket.emit('getRtpCapabilities', { salaId }, async (caps) => {
      if (caps.error) return log('Error: ' + caps.error);
      const device = new Device();
      await device.load({ routerRtpCapabilities: caps });
      log('Device cargado con codecs: ' + device.rtpCapabilities.codecs.map((c) => c.mimeType).join(', '));
      socket.emit('createTransport', { direction: 'recv' }, (params) => {
        if (params.error) return log('Error: ' + params.error);
        const transporte = device.createRecvTransport(params);
        transporte.on('connect', ({ dtlsParameters }, ok, fail) => {
          socket.emit('connectTransport', { transportId: params.id, dtlsParameters }, (r) => (r.error ? fail(new Error(r.error)) : ok()));
        });
        socket.emit('consume', { salaId, rtpCapabilities: device.rtpCapabilities }, async (lista) => {
          if (lista.error) return log('Error: ' + lista.error);
          if (lista.length === 0) return log('La sala todavía no tiene video. Pulsa la sala de nuevo cuando el punto de emergencia esté transmitiendo.');
          const pistas = [];
          for (const c of lista) {
            const consumer = await transporte.consume(c);
            pistas.push(consumer.track);
            log(`Recibiendo ${c.kind}`);
          }
          const video = document.getElementById('video');
          video.srcObject = new MediaStream(pistas);
          await video.play();
        });
      });
    });
  });
}
