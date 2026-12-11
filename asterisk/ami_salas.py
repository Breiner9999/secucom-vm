#!/usr/bin/env python3
import socket, json, time, os, urllib.request
from datetime import datetime

AMI = ("127.0.0.1", 5038)
USER, SECRET = "secucom", "CAMBIAR_ESTA_CLAVE"
SALAS_URL = "http://192.168.56.20:3000"
DIR = "/tmp/secucom_salas"

def http(metodo, ruta):
    req = urllib.request.Request(SALAS_URL + ruta, method=metodo)
    with urllib.request.urlopen(req, timeout=5) as r:
        return json.loads(r.read())

def bloques(sock):
    buf = b""
    while True:
        datos = sock.recv(4096)
        if not datos:
            return
        buf += datos
        while b"\r\n\r\n" in buf:
            bloque, buf = buf.split(b"\r\n\r\n", 1)
            yield bloque.decode(errors="replace")

def parsear(bloque):
    ev = {}
    for linea in bloque.splitlines():
        if ":" in linea:
            k, _, v = linea.partition(":")
            ev[k.strip()] = v.strip()
    return ev

def main():
    with socket.create_connection(AMI) as s:
        s.sendall(f"Action: Login\r\nUsername: {USER}\r\nSecret: {SECRET}\r\n\r\n".encode())
        print("Escuchando colgados para cerrar salas de 911...", flush=True)
        for bloque in bloques(s):
            ev = parsear(bloque)
            if ev.get("Event") != "Hangup":
                continue
            ruta = os.path.join(DIR, ev.get("Uniqueid", ""))
            if not os.path.exists(ruta):
                continue
            sala = open(ruta).read().strip()
            inicio = time.time()
            http("DELETE", f"/emergencia/{sala}")
            ms = (time.time() - inicio) * 1000
            os.remove(ruta)
            print(f"{datetime.now().isoformat()} | sala cerrada {sala} | latencia_cierre={ms:.1f} ms", flush=True)

if __name__ == "__main__":
    main()
