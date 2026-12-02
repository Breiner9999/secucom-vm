import { Device } from 'mediasoup-client';
import { io } from 'socket.io-client';

const SERVIDOR = 'http://192.168.56.20:3000';
const log = (t) => { document.getElementById('log').textContent += t + '\n'; };

async function iniciar() {
  const res = await fetch(SERVIDOR + '/emergencia', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ origen: 'camara-101' }),
  });
  const { salaId } = await res.json();
  document.getElementById('sala').textContent = 'Sala: ' + salaId;
  log('Sala creada: ' + salaId);

  const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
  document.getElementById('local').srcObject = stream;

  const socket = io(SERVIDOR);
  socket.on('connect', () => {
    socket.emit('getRtpCapabilities', { salaId }, async (caps) => {
      if (caps.error) return log('Error: ' + caps.error);
      const device = new Device();
      await device.load({ routerRtpCapabilities: caps });
      socket.emit('createTransport', { direction: 'send' }, (params) => {
        const transporte = device.createSendTransport(params);
        transporte.on('connect', ({ dtlsParameters }, ok, fail) => {
          socket.emit('connectTransport', { transportId: params.id, dtlsParameters }, (r) => (r.error ? fail(new Error(r.error)) : ok()));
        });
        transporte.on('produce', ({ kind, rtpParameters }, ok, fail) => {
          socket.emit('produce', { transportId: params.id, kind, rtpParameters }, (r) => (r.error ? fail(new Error(r.error)) : ok({ id: r.id })));
        });
        for (const track of stream.getTracks()) {
          transporte.produce({ track });
        }
        log('Transmitiendo video y audio a la sala');
      });
    });
  });
}

document.getElementById('iniciar').onclick = () => iniciar().catch((e) => log('Error: ' + e.message));
