#!/usr/bin/env python3
import sys, os, json, time, urllib.request
from datetime import datetime

SALAS_URL = "http://192.168.56.20:3000"
DIR = "/tmp/secucom_salas"
LOG = "/var/log/asterisk/secucom_emergencias.log"

def leer_entorno():
    env = {}
    for linea in sys.stdin:
        linea = linea.strip()
        if not linea:
            break
        k, _, v = linea.partition(':')
        env[k.strip()] = v.strip()
    return env

env = leer_entorno()
origen = env.get('agi_callerid', 'desconocido')
canal = env.get('agi_channel', 'desconocido')
uid = env.get('agi_uniqueid', 'desconocido')

inicio = time.time()
req = urllib.request.Request(SALAS_URL + '/emergencia',
                             data=json.dumps({'origen': origen}).encode(),
                             method='POST', headers={'Content-Type': 'application/json'})
with urllib.request.urlopen(req, timeout=5) as r:
    sala = json.loads(r.read())['salaId']
ms = (time.time() - inicio) * 1000

os.makedirs(DIR, exist_ok=True)
os.chmod(DIR, 0o777)
with open(os.path.join(DIR, uid), 'w') as f:
    f.write(sala)

with open(LOG, 'a') as f:
    f.write(f"{datetime.now().isoformat()} | canal={canal} | origen={origen} | sala={sala} | latencia_creacion={ms:.1f} ms\n")
