\# SecuCom-VM



Sistema de videovigilancia y alertas de emergencia con Comunicaciones Unificadas.

Proyecto final de Comunicaciones Unificadas, Universidad del Cauca, 2026-II.



\## Arquitectura



Tres máquinas virtuales creadas con Vagrant y VirtualBox:



| Nodo | IP | Función |

|---|---|---|

| servidor | 192.168.56.10 | Asterisk (PJSIP, cola de emergencias, AMI y AGI) |

| multimedia | 192.168.56.20 | Servidor Mediasoup (salas de video WebRTC) |

| consola | 192.168.56.30 | Consola del operador y punto de emergencia (web) |



\## Requisitos



\- VirtualBox 7.x

\- Vagrant 2.4 o superior

\- Node.js 20 y Python 3.10 (se instalan con el aprovisionamiento)



\## Instalación



1\. Clonar el repositorio y entrar a la carpeta.

2\. Copiar el `Vagrantfile` y la carpeta `provision` a la raíz del proyecto.

3\. Ejecutar `vagrant up`.

4\. Configurar Asterisk con los archivos de `asterisk/` y reemplazar `CAMBIAR\_ESTA\_CLAVE` por claves propias.

5\. En `multimedia`, ejecutar `npm install` y `node server.js`.

6\. En `consola`, ejecutar `npm install`, empaquetar con esbuild y servir `public/` en el puerto 8080.



\## Configuración de claves



Antes de usar el proyecto, reemplaza `CAMBIAR\_ESTA\_CLAVE` en:



\- `asterisk/pjsip-secucom.conf` (contraseñas de los endpoints `1000`, `101` y `102`).

\- `asterisk/manager-secucom.conf` (contraseña del usuario AMI `secucom`).

\- `asterisk/ami\_salas.py` (la misma contraseña de AMI).



\## Pruebas realizadas



\- Registro de softphones (`pjsip show endpoints`).

\- Llamada de `101` a `911` que pasa por la cola `emergencias` y llega al operador.

\- Creación automática de sala por el AGI y cierre por el listener AMI al colgar.

\- Transmisión de video desde el punto de emergencia y recepción en la consola del operador.



Latencias medidas: creación de sala 17.8 ms y cierre de sala 13.1 ms.



\## Limitaciones



\- El operador debe pulsar la sala para ver el video; no se conecta automáticamente.

\- El video de la llamada `911` no se conecta automáticamente a la sala; la prueba de video se hizo desde la página del punto de emergencia.

\- Las latencias son de una sola medición.



\## Autores



Breiner Alexis Mamian Valencia, Juan Miguel Guerrero y Robinson Narvaez Burbano.

