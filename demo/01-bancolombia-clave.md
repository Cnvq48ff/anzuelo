# Anzuelo · informe de `01-bancolombia-clave.eml`

**Veredicto: MALICIOSO** · puntaje de reglas 100/100 · solo reglas (modo sin IA)
⚠️ Requiere revisión humana.

## Registro de la evidencia
- Archivo: `01-bancolombia-clave.eml` (1030 bytes)
- SHA-256: `f7596ec363e3fa0c528b2c4e03a946a0b058e5c71484db92b4d500bb059fa795`
- Leído (UTC): 2026-12-18T05:14:58Z · Anzuelo 0.1.0

- De: Bancolombia Alertas <alertas@bancolombia-seguridad[.]top>
- Asunto: Su cuenta sera bloqueada en 24 horas

## Hallazgos (reglas)

| Peso | Hallazgo | Evidencia | ATT&CK / OWASP |
|---|---|---|---|
| 20 | El correo no pasa la autenticación del dominio | SPF=fail, DKIM=none, DMARC=fail | T1566 (Acceso inicial) |
| 25 | Dice ser Bancolombia pero escribe desde otro dominio | remitente alertas@bancolombia-seguridad[.]top; oficiales: bancolombia.com, grupobancolombia.com, bancolombia.com.co | T1656 (Evasión (suplantación)) |
| 30 | Enlace a un dominio que imita a Bancolombia | bancolombia-seguridad[.]top: contiene «bancolombia» pero no es un dominio oficial de Bancolombia | T1583.001 (Desarrollo de recursos (dominio)) |
| 8 | Dominio con terminación muy usada en fraudes | bancolombia-seguridad[.]top | T1583.001 (Desarrollo de recursos (dominio)) |
| 25 | El enlace muestra un sitio y lleva a otro | se ve «https://www.bancolombia.com/personas» → va a bancolombia-seguridad[.]top | T1566.002 (Acceso inicial) |
| 12 | Las respuestas van a otro dominio | Reply-To: soporte[.]bancolombia[.]co@correo-gratis[.]example | T1566 (Acceso inicial) |
| 5 | El servidor de envío es de otro dominio | Return-Path: rebote@envios-masivos[.]xyz | T1566 (Acceso inicial) |
| 12 | Presiona con urgencia o amenaza | 24 horas, bloqueada | T1566 (Ingeniería social) |
| 22 | Pide claves, códigos o datos | actualiza sus datos, clave, codigo de seguridad, ingrese aqui | T1598.003 (Reconocimiento (robo de credenciales)) |

## Segunda opinión de IA
- No se usó IA (modo solo reglas).

## IOCs (desactivados)
- urls: `hxxps://www[.]bancolombia[.]com/personas`, `hxxp://bancolombia-seguridad[.]top/personas/login?id=88421`
- dominios: `www[.]bancolombia[.]com`, `bancolombia-seguridad[.]top`

## Qué hacer
No abras enlaces ni adjuntos, no respondas y repórtalo. Si ya diste datos, llama a tu banco por el número del respaldo de la tarjeta y cambia tus claves.
