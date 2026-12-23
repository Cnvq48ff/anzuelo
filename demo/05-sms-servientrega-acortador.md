# Anzuelo · informe de `05-sms-servientrega-acortador.txt`

**Veredicto: SOSPECHOSO** · puntaje de reglas 50/100 · solo reglas (modo sin IA)
⚠️ Requiere revisión humana.

## Registro de la evidencia
- Archivo: `05-sms-servientrega-acortador.txt` (158 bytes)
- SHA-256: `4b8c52c2a457309719124d087759cd531aa8bd923b62871a5b20d1543b775d4d`
- Leído (UTC): 2026-12-18T05:14:58Z · Anzuelo 0.1.0

## Hallazgos (reglas)

| Peso | Hallazgo | Evidencia | ATT&CK / OWASP |
|---|---|---|---|
| 12 | Mensaje a nombre de Servientrega desde un número de celular común | las entidades suelen usar códigos cortos (p. ej. 85xxx), no celulares de 10 dígitos | T1656 (Evasión (suplantación)) |
| 12 | Enlace acortado que esconde el destino real | bit[.]ly | T1660 (Acceso inicial) |
| 12 | Presiona con urgencia o amenaza | hoy mismo, retenido | T1566 (Ingeniería social) |
| 14 | Pide claves, códigos o datos | actualice sus datos | T1598.003 (Reconocimiento (robo de credenciales)) |

## Segunda opinión de IA
- No se usó IA (modo solo reglas).

## IOCs (desactivados)
- urls: `hxxps://bit[.]ly/sv-entrega-co`
- dominios: `bit[.]ly`

## Qué hacer
No uses los enlaces del mensaje. Entra a la entidad escribiendo tú la dirección o por su app oficial y confirma allí.
