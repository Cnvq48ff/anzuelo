# Anzuelo · informe de `06-sms-transferencia-pendiente.txt`

**Veredicto: MALICIOSO** · puntaje de reglas 61/100 · solo reglas (modo sin IA)
⚠️ Requiere revisión humana.

## Registro de la evidencia
- Archivo: `06-sms-transferencia-pendiente.txt` (179 bytes)
- SHA-256: `f469eb45018ccfbb7cc5b5b21761ed63f938c1b79228e9528b283ab5ed279eb4`
- Leído (UTC): 2026-12-18T05:14:58Z · Anzuelo 0.1.0

## Hallazgos (reglas)

| Peso | Hallazgo | Evidencia | ATT&CK / OWASP |
|---|---|---|---|
| 30 | Enlace a un dominio que imita a Bancolombia | bancolombia[.]transferencias-co[.]click: contiene «bancolombia» pero no es un dominio oficial de Bancolombia | T1583.001 (Desarrollo de recursos (dominio)) |
| 8 | Dominio con terminación muy usada en fraudes | bancolombia[.]transferencias-co[.]click | T1583.001 (Desarrollo de recursos (dominio)) |
| 9 | Presiona con urgencia o amenaza | pendiente | T1566 (Ingeniería social) |
| 14 | Pide claves, códigos o datos | clave | T1598.003 (Reconocimiento (robo de credenciales)) |

## Segunda opinión de IA
- No se usó IA (modo solo reglas).

## IOCs (desactivados)
- urls: `hxxp://bancolombia[.]transferencias-co[.]click`
- dominios: `bancolombia[.]transferencias-co[.]click`

## Qué hacer
No abras enlaces ni adjuntos, no respondas y repórtalo. Si ya diste datos, llama a tu banco por el número del respaldo de la tarjeta y cambia tus claves.
