# Anzuelo · informe de `02-dian-adjunto-html.eml`

**Veredicto: MALICIOSO** · puntaje de reglas 100/100 · solo reglas (modo sin IA)
⚠️ Requiere revisión humana.

## Registro de la evidencia
- Archivo: `02-dian-adjunto-html.eml` (1199 bytes)
- SHA-256: `e7552064a11189eecebaa379e1f9e2c0191ec5d485a3b4bd9deb3cf06ba6f481`
- Leído (UTC): 2026-12-18T05:14:58Z · Anzuelo 0.1.0

- De: DIAN Notificaciones <notificaciones@dian-notificaciones[.]xyz>
- Asunto: Factura electronica pendiente - evite multa

## Hallazgos (reglas)

| Peso | Hallazgo | Evidencia | ATT&CK / OWASP |
|---|---|---|---|
| 20 | El correo no pasa la autenticación del dominio | SPF=softfail, DKIM=fail, DMARC=fail | T1566 (Acceso inicial) |
| 25 | Dice ser DIAN pero escribe desde otro dominio | remitente notificaciones@dian-notificaciones[.]xyz; oficiales: dian.gov.co | T1656 (Evasión (suplantación)) |
| 30 | Enlace a un dominio que imita a DIAN | dian-documentos[.]xyz: contiene «dian» pero no es un dominio oficial de DIAN | T1583.001 (Desarrollo de recursos (dominio)) |
| 8 | Dominio con terminación muy usada en fraudes | dian-documentos[.]xyz | T1583.001 (Desarrollo de recursos (dominio)) |
| 15 | Presiona con urgencia o amenaza | evite, hoy mismo, multa, pendiente | T1566 (Ingeniería social) |
| 25 | Adjunto de un tipo usado para atacar | Factura_DIAN_2026.pdf.html (text/html, SHA-256 7693bbd0002bc2ef…) | T1566.001 (Acceso inicial) |
| 25 | El adjunto trae un formulario que envía datos a internet | hxxps://dian-documentos[.]xyz/recibir[.]php | T1566.001 (Acceso inicial) |

## Segunda opinión de IA
- No se usó IA (modo solo reglas).

## IOCs (desactivados)
- urls: `hxxps://dian-documentos[.]xyz/recibir[.]php`
- dominios: `dian-documentos[.]xyz`

## Qué hacer
No abras enlaces ni adjuntos, no respondas y repórtalo. Si ya diste datos, llama a tu banco por el número del respaldo de la tarjeta y cambia tus claves.
